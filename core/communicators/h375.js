// Ручной HART-коммуникатор класса 375 с цифровой клавиатурой: модель меню, петли и датчика, шаг 1 мс.
// Клавиши, дерево меню и быстрые коды — инструкция HART375 (2024), разд. 1, 3, 4 и табл. 1.
// Своё РЭ на SIC-H375 в открытом доступе не найдено. Английские подписи, списки значений и время опроса приняты для стенда.
(root => {
  const SLEEP = 600000, POLL = 250, URL = 20;
  const UNITS = { bar: 1, kPa: 100, MPa: 0.1 };
  const LETTERS = { 1: 'STU', 2: 'VWX', 3: 'YZ/', 4: 'JKL', 5: 'MNO', 6: 'PQR', 7: 'ABC', 8: 'DEF', 9: 'GHI', 0: '#%&', '.': '< >', '-': '*:+' };
  const SOFT = ['Cancel', 'Clear', 'Del', 'OK'];
  // [подпись на экране, перевод, действие]; строка — меню, функция — команда, null — пункт в инструкции не описан.
  const MENUS = {
    main: ['HART Communicator', [['Online device', 'Подключённый прибор', m => poll(m, [0])], ['Battery level', 'Заряд батареи', m => open(m, { k: 'battery' })], ['Polling', 'Опрос приборов', 'polling']]],
    polling: ['Polling', [['Single address', 'Опрос одного адреса', m => edit(m, 'addr')], ['Multi address', 'Опрос адресов 0–15', m => poll(m, range(0, 15))]]],
    online: ['Online', [['Process variables', 'Переменные процесса', m => open(m, { k: 'pv' })], ['Diag/Service', 'Диагностика и сервис', 'service'], ['Basic setup', 'Основные настройки', 'basic'], ['Detailed setup', 'Подробные настройки', 'detail']]],
    service: ['Diag/Service', [['Self test', 'Самопроверка прибора', m => note(m, m.net.sensor ? 'Self test failed: sensor fault' : 'Self test passed')], ['Loop test', 'Проверка контура', m => open(m, { k: 'list', id: 'loop', sel: 0 })], ['Calibration', 'Калибровка', 'cal']]],
    cal: ['Calibration', [['Range adjust', 'Подстройка пределов', null], ['D/A trim', 'Подстройка токового выхода', m => { m.dev.fix = 4; edit(m, 'da4'); }], ['Sensor trim', 'Подстройка сенсора', 'sensor']]],
    sensor: ['Sensor trim', [['Zero trim', 'Подстройка нуля', m => ask(m, 'Apply zero pressure to sensor, then press OK', 'zero')]]],
    basic: ['Basic setup', [['Manufacturer', 'Изготовитель', m => note(m, 'Training device')], ['Model', 'Тип прибора', m => note(m, 'Pressure transmitter')], ['Device ID', 'Серийный номер', m => note(m, 'ID ' + m.dev.id)], ['Tag', 'Позиция прибора', m => edit(m, 'tag')], ['Device info', 'Сведения о приборе', 'info'], ['Revision', 'Версия протокола', m => note(m, 'HART rev. 5')]]],
    info: ['Device info', [['Date', 'Дата', m => edit(m, 'date')], ['---', 'Пункт в найденной инструкции не описан', null], ['Descriptor', 'Описание', m => edit(m, 'desc')], ['Message', 'Сообщение', m => edit(m, 'msg')], ['Final asmbly num', 'Номер сборки', m => edit(m, 'asm')]]],
    detail: ['Detailed setup', [['Sensors', 'Сенсор', m => note(m, 'Sensor limits 0...' + num(URL * UNITS[m.dev.unit]) + ' ' + m.dev.unit)], ['Signal condition', 'Параметры сигнала', 'signal']]],
    signal: ['Signal condition', [['PV unit', 'Единицы измерения', m => open(m, { k: 'list', id: 'unit', sel: LISTS.unit.indexOf(m.dev.unit) })], ['URV', 'Верхний предел, 20 мА', m => edit(m, 'urv')], ['LRV', 'Нижний предел, 4 мА', m => edit(m, 'lrv')], ['Damping', 'Демпфирование', m => edit(m, 'damp')], ['Transfer function', 'Функция преобразования', m => open(m, { k: 'list', id: 'xfer', sel: m.dev.xfer })], ['Alarm select', 'Ток при отказе', m => open(m, { k: 'list', id: 'alarm', sel: m.dev.alarm })]]],
  };
  const LISTS = { loop: ['4 mA', '20 mA', 'Other', 'End'], unit: Object.keys(UNITS), xfer: ['Linear', 'Square root'], alarm: ['High', 'Low'] };
  const LISTRU = { loop: ['Зафиксировать 4 мА', 'Зафиксировать 20 мА', 'Ввести другой ток', 'Закончить проверку'], unit: ['бар', 'кПа', 'МПа'], xfer: ['Линейная', 'Корень квадратный'], alarm: ['Высокий ток', 'Низкий ток'] };
  const TITLES = { loop: 'Loop test', unit: 'PV unit', xfer: 'Transfer function', alarm: 'Alarm select', addr: 'Poll address 0-15', tag: 'Tag (8 max)', date: 'Date', desc: 'Descriptor', msg: 'Message', asm: 'Final asmbly num', urv: 'URV', lrv: 'LRV', damp: 'Damping, s', other: 'Output, mA', da4: 'Meter at 4 mA', da20: 'Meter at 20 mA' };
  const TEXT = { tag: 8, desc: 16, msg: 32, date: 10 };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const num = (x, n = 4) => String(+x.toFixed(n));
  function create(o = {}) {
    const m = {
      on: true, boot: 0, light: true, batt: 72, idle: 0, noSleep: false, time: 0, shift: 0, event: '', stack: [], ma: 4,
      net: { a: false, b: false, R: 250, E: 24, broken: false, sensor: false, ...o.net },
      dev: { addr: 0, tag: 'PT-101', id: '375201', date: '01/01/26', desc: '', msg: '', asm: '1', unit: 'bar', p: 5, lrv: 0, urv: 10, damp: 0.5, xfer: 0, alarm: 0, bias: 0, trim: 0, g: 1, o: 0, fix: null, pv: 5, ...o.dev },
    };
    m.dev.pv = m.dev.p + m.dev.bias + m.dev.trim;
    m.ma = real(m);
    m.stack = [{ k: 'menu', id: 'main', sel: 0 }];
    if (o.online) m.stack.push({ k: 'menu', id: 'online', sel: 0 });
    return m;
  }
  const top = m => m.stack[m.stack.length - 1];
  const open = (m, s) => { m.stack.push(s); };
  const online = m => m.stack.some(s => s.id === 'online');
  const wired = m => m.net.a && m.net.b;
  // Разд. 1.2 и 5.1 инструкции: нагрузка 250–500 Ом, датчик под питанием, клеммы подключены.
  const link = m => wired(m) && !m.net.broken && m.net.E > 0 && m.net.R >= 250 && m.net.R <= 500;
  const percent = d => { const x = (d.pv - d.lrv) / (d.urv - d.lrv); return 100 * (d.xfer ? Math.sqrt(Math.max(0, x)) : x); };
  function digital(m) {
    const d = m.dev;
    if (d.fix != null) return d.fix;
    if (d.addr) return 4;
    if (m.net.sensor) return d.alarm ? 3.6 : 21.75;
    return clamp(4 + 0.16 * percent(d), 3.9, 20.8);
  }
  const real = m => (m.net.broken || !m.net.E ? 0 : digital(m) * m.dev.g + m.dev.o);
  const note = (m, text, back = 1) => open(m, { k: 'msg', text, soft: ['OK'], focus: 0, back });
  const ask = (m, text, act) => open(m, { k: 'msg', text, soft: ['Cancel', 'OK'], focus: 1, act, back: 1 });
  const poll = (m, list) => open(m, { k: 'poll', list, i: 0, t: 0 });
  function value(m, id) {
    const d = m.dev;
    return id === 'urv' || id === 'lrv' ? num(d[id] * UNITS[d.unit]) : id === 'addr' ? '0' : id === 'other' ? '' : id === 'da4' ? '4' : id === 'da20' ? '20' : String(d[id]);
  }
  function edit(m, id) { m.shift = 0; open(m, { k: 'edit', id, text: value(m, id), focus: 3 }); }
  function lost(m) {
    m.dev.fix = null;
    m.stack = [m.stack[0]];
    open(m, { k: 'msg', text: 'No response from device', soft: ['OK'], focus: 0, back: 1 });
  }
  function found(m) { m.stack = [m.stack[0], { k: 'menu', id: 'online', sel: 0 }]; m.stack[0].sel = 0; }
  // Запись параметра. Возвращает текст ошибки.
  function save(m, s) {
    const d = m.dev, text = s.text.trim(), v = Number(text), numeric = !(s.id in TEXT);
    if (numeric && (!/^-?(\d+\.?\d*|\.\d+)$/.test(text))) return 'Enter a number';
    if (s.id === 'addr') { if (!Number.isInteger(v) || v < 0 || v > 15) return 'Address 0-15 only'; m.stack.pop(); poll(m, [v]); return; }
    if (s.id === 'other') { if (v < 4 || v > 20) return 'Enter 4-20 mA'; d.fix = v; m.stack.pop(); return; }
    if (s.id === 'da4' || s.id === 'da20') {
      if (Math.abs(v - (s.id === 'da4' ? 4 : 20)) > 1) return 'Value out of limits';
      if (s.id === 'da4') { m.r4 = v; d.fix = 20; m.stack.pop(); edit(m, 'da20'); return; }
      const k = 16 / (v - m.r4);
      d.g *= k; d.o = 4 + (d.o - m.r4) * k; d.fix = null;
      m.stack.pop(); note(m, 'D/A trim done'); return;
    }
    if (s.id === 'urv' || s.id === 'lrv') {
      const x = v / UNITS[d.unit], lo = s.id === 'lrv' ? x : d.lrv, hi = s.id === 'urv' ? x : d.urv;
      if (lo < 0 || hi > URL || hi - lo < 0.2) return 'Value out of limits';
      d[s.id] = +x.toFixed(6);
    } else if (s.id === 'damp') { if (v < 0 || v > 32) return 'Enter 0-32 s'; d.damp = v; }
    else if (s.id === 'asm') d.asm = text;
    else { if (s.id === 'tag' && !text) return 'Tag is empty'; d[s.id] = text; }
    m.stack.pop(); note(m, 'Parameter sent');
  }
  function choose(m, s) {
    const d = m.dev;
    if (s.id === 'loop') {
      if (s.sel < 2) d.fix = s.sel ? 20 : 4;
      else if (s.sel === 2) edit(m, 'other');
      else { d.fix = null; m.stack.pop(); }
      return;
    }
    if (s.id === 'unit') d.unit = LISTS.unit[s.sel]; else d[s.id] = s.sel;
    m.stack.pop(); note(m, 'Parameter sent');
  }
  function softKey(m, s) {
    if (s.k === 'edit') {
      const a = SOFT[s.focus];
      if (a === 'Cancel') { m.stack.pop(); if (/^da/.test(s.id)) m.dev.fix = null; }
      if (a === 'Clear') s.text = '';
      if (a === 'Del') s.text = s.text.slice(0, -1);
      if (a === 'OK') { const e = save(m, s); if (e) note(m, e); }
      return;
    }
    const a = s.soft[s.focus];
    m.stack.pop();
    if (a !== 'OK' || !s.act) return;
    if (s.act === 'search') poll(m, range(1, 15));
    if (s.act === 'zero') {
      const d = m.dev, raw = d.p + d.bias + d.trim;
      if (Math.abs(raw) > 0.03 * URL) note(m, 'Zero trim failed: pressure too high');
      else { d.trim -= raw; note(m, 'Zero trim done'); }
    }
  }
  function off(m) { m.on = false; m.boot = 0; m.shift = 0; m.dev.fix = null; m.stack = [{ k: 'menu', id: 'main', sel: 0 }]; }
  function press(m, key) {
    m.event = '';
    if (key === 'a' || key === 'b') { m.net[key] = !m.net[key]; return ''; }
    if (key === 'fault') { m.net.broken = !m.net.broken; return ''; }
    if (key === 'skip') { m.idle = SLEEP - 1500; return ''; }
    if (key === 'PWR!') {
      if (m.on) off(m); else { off(m); m.on = true; m.light = true; m.boot = 1000; m.idle = 0; }
      return '';
    }
    if (!m.on) return 'Коммуникатор выключен. Удерживайте I/O около 1 с.';
    if (m.boot) return '';
    m.idle = 0;
    if (key === 'S3!') { m.light = !m.light; m.shift = 0; return ''; }
    if (key === 'PWR') return 'Для выключения удерживайте I/O около 1 с.';
    key = key.replace('!', '');
    const s = top(m), n = s.k === 'menu' ? MENUS[s.id][1].length : s.k === 'list' ? LISTS[s.id].length : 0;
    if (/^S[123]$/.test(key)) { if (s.k !== 'edit') return 'Клавиши сдвига нужны при вводе букв.'; m.shift = m.shift === +key[1] ? 0 : +key[1]; return ''; }
    if (s.k === 'poll') return 'Идёт опрос.';
    if (s.k === 'edit' || s.k === 'msg') {
      const q = s.k === 'edit' ? 4 : s.soft.length;
      if (key === 'LT') s.focus = Math.max(0, s.focus - 1);
      else if (key === 'RT') s.focus = Math.min(q - 1, s.focus + 1);
      else if (key === 'ENT') softKey(m, s);
      else if (s.k === 'edit' && key in LETTERS) {
        const c = m.shift ? LETTERS[key][m.shift - 1] : key;
        m.shift = 0;
        if (!(s.id in TEXT) && !/[\d.-]/.test(c)) return 'Здесь вводят только число.';
        if (s.text.length >= (TEXT[s.id] || 8)) return 'Поле заполнено.';
        s.text += c;
      } else return 'Стрелки ← → выбирают экранную клавишу, »» её нажимает.';
      return '';
    }
    if (key === 'LT') {
      if (m.stack.length < 2) return 'Это главное меню.';
      if (s.id === 'loop') m.dev.fix = null;
      m.stack.pop();
      return '';
    }
    if (!n) return 'Для возврата нажмите ←.';
    if (key === 'UP') { s.sel = (s.sel + n - 1) % n; return ''; }
    if (key === 'DN') { s.sel = (s.sel + 1) % n; return ''; }
    if (key === 'ENT') return 'Пункт меню открывают клавишей → или цифрой.';
    if (key !== 'RT') { if (!(+key >= 1 && +key <= n)) return 'Такого пункта нет.'; s.sel = +key - 1; }
    if (s.k === 'list') { choose(m, s); return ''; }
    const go = MENUS[s.id][1][s.sel][2];
    if (!go) return 'В найденной инструкции этот пункт не описан. Сверяйтесь с РЭ своего прибора.';
    if (typeof go === 'string') open(m, { k: 'menu', id: go, sel: 0 }); else go(m);
    return '';
  }
  function advance(m, ms) {
    const d = m.dev, step = 1 - Math.exp(-0.001 / Math.max(d.damp, 0.001)), loop = 1 - Math.exp(-1 / 40);
    for (let i = 0; i < ms; i++) {
      m.time++;
      d.pv += (d.p + d.bias + d.trim - d.pv) * step;
      m.ma += (real(m) - m.ma) * loop;
      if (!m.on) continue;
      if (m.boot) { if (!--m.boot) poll(m, [0]); continue; }
      if (!m.noSleep && ++m.idle >= SLEEP) { off(m); continue; }
      const s = top(m);
      if (s.k === 'poll') {
        if (++s.t < POLL) continue;
        s.t = 0;
        if (link(m) && s.list[s.i] === d.addr) { found(m); continue; }
        if (++s.i < s.list.length) continue;
        m.stack.pop();
        if (s.list.length === 1 && s.list[0] === 0) ask(m, 'Address 0: device not found. Search others?', 'search');
        else note(m, 'Device not found');
      } else if (online(m) && m.time % 500 === 0 && !link(m)) lost(m);
    }
  }
  // Восемь строк по 21 знаку. inv — выделенная строка, soft — нижняя строка экранных клавиш.
  function screen(m) {
    if (!m.on) return null;
    if (m.boot) return { title: '', rows: ['', '', '  HART Communicator', '', '     Starting...'].map(t => ({ t })) };
    const s = top(m), d = m.dev, row = t => ({ t });
    const wrap = t => t.split(' ').reduce((a, w) => { const e = a[a.length - 1]; if (e && (e + ' ' + w).length <= 21) a[a.length - 1] = e + ' ' + w; else a.push(w); return a; }, []).map(row);
    if (s.k === 'menu') return { title: s.id === 'online' ? d.tag || 'Online' : MENUS[s.id][0], rows: MENUS[s.id][1].map(([t], i) => ({ t: i + 1 + ' ' + t, inv: i === s.sel })), ru: MENUS[s.id][1][s.sel][1] };
    if (s.k === 'list') return { title: TITLES[s.id], rows: [...LISTS[s.id].map((t, i) => ({ t: i + 1 + ' ' + t, inv: i === s.sel })), ...(s.id === 'loop' ? [row(''), row('AO ' + digital(m).toFixed(3) + ' mA')] : [])], ru: LISTRU[s.id][s.sel] };
    if (s.k === 'pv') return { title: 'Process variables', rows: [row('PV'), { t: (d.pv * UNITS[d.unit]).toFixed(3) + ' ' + d.unit, right: true }, row('% range'), { t: percent(d).toFixed(2) + ' %', right: true }, row('AO'), { t: digital(m).toFixed(3) + ' mA', right: true }], ru: 'Переменная, процент шкалы и ток' };
    if (s.k === 'battery') return { title: 'Battery level', rows: [row(''), { t: m.batt + ' %', big: true }], bar: m.batt, ru: 'Заряд батареи' };
    if (s.k === 'poll') return { title: 'Polling', rows: [row(''), row('Polling address ' + s.list[s.i]), row(''), row('Please wait...')], ru: 'Поиск прибора по адресу' };
    if (s.k === 'msg') return { title: 'Message', rows: wrap(s.text), soft: s.soft, focus: s.focus, ru: 'Сообщение. »» нажимает выделенную клавишу' };
    const rows = s.text.length > 20 ? [row(s.text.slice(0, 20)), row(s.text.slice(20))] : [row(s.text)];
    rows[rows.length - 1].cursor = true;
    return { title: TITLES[s.id], rows: [row(''), ...rows, ...(m.shift ? [row(''), row('SHIFT ' + ['left', 'center', 'right'][m.shift - 1])] : [])], unit: s.id === 'urv' || s.id === 'lrv' ? d.unit : '', soft: SOFT, focus: s.focus, ru: 'Ввод значения' };
  }

  const GROUPS = ['Связь с прибором', 'Чтение данных', 'Настройка датчика', 'Проверка и подстройка', 'Поиск неисправности'];
  const S = (k, t, u, more) => ({ k, t, u, ...more });
  const wires = [S('a', 'Подключите первый провод', 'Коммуникатор ставят параллельно датчику или нагрузке 250 Ом. Полярность не важна.'), S('b', 'Подключите второй провод', 'Обе клеммы заняты, можно выходить на связь.')];
  const digit = (n, t, u) => S(String(n), 'Цифра ' + n + ' → ' + t, u || 'Цифра сразу открывает пункт меню. То же делают стрелки ↓ и →.');
  const clear = [S('LT', '← к клавише Del', 'Внизу экрана четыре экранные клавиши. Стрелки двигают выделение.'), S('LT', '← к клавише Clear', 'Clear стирает всё поле.'), S('ENT', '»» — очистить поле', 'Клавиша »» нажимает выделенную экранную клавишу.')];
  const send = [S('RT', '→ к клавише Del', 'Возвращаемся к OK.'), S('RT', '→ к клавише OK', 'OK отправляет значение в прибор.'), S('ENT', '»» — отправить', 'После записи появится сообщение Parameter sent.')];
  const okay = S('ENT', '»» — закрыть сообщение', 'OK уже выделена.');
  const type = text => [...text].flatMap(c => {
    if (/[\d.-]/.test(c)) return [S(c, 'Введите «' + c + '»', 'Набираем ' + text + '.')];
    const [k, l] = Object.entries(LETTERS).find(([, l]) => l.includes(c)), i = l.indexOf(c);
    return [S('S' + (i + 1), 'Сдвиг: ' + ['левая', 'средняя', 'правая'][i] + ' буква', 'Сначала клавиша сдвига, потом буква. Одновременно не нажимают.'), S(k, 'Буква «' + c + '» на клавише ' + k, 'На клавише написано ' + l + '.')];
  });
  const change = (id, text) => [...clear, ...type(text), ...send, okay];
  const signal = [digit(4, 'Detailed setup'), digit(2, 'Signal condition')];
  const press1 = ['Давление', 0, 20, 0.1, 'бар', 'p'], ohm = ['Сопротивление нагрузки', 50, 700, 10, 'Ом', 'R'];
  const L = [], ready = { net: { a: true, b: true }, online: true };
  const add = (group, name, tag, setup, o) => L.push({ group, name, tag, setup, load: 'Датчик давления · HART', slider: press1, ...o });
  add(0, 'Подключить и включить', 'I/O', {}, {
    init: off, desc: 'После включения коммуникатор сам ищет прибор с адресом 0 и открывает его меню.',
    math: 'Датчик — БП 24 В — нагрузка 250 Ом.\nКоммуникатор подключают параллельно датчику или нагрузке.\nТок петли он сам не измеряет.',
    steps: [...wires, S('PWR!', 'Удерживайте I/O', 'Около 1 с.'), S('wait', 'Дождитесь ответа прибора', 'Идёт опрос адреса 0.', { until: online })], ok: online, result: () => 'Прибор найден · адрес 0', src: 'HART375, 1.2–1.3, 4' });
  add(0, 'Меню и подсветка', '↑ ↓ → ←', ready, {
    desc: 'Стрелки ↑ ↓ двигают строку, → открывает пункт, ← возвращает назад. Подсветкой управляет правая нижняя клавиша.',
    math: 'Правая клавиша сдвига, удержание 1 с → подсветка.\nИз любого меню несколько нажатий ← ведут в главное.',
    steps: [S('DN', '↓ на Diag/Service', 'Выделение перейдёт на вторую строку.'), S('RT', '→ открыть пункт', 'Открылось меню диагностики.'), S('LT', '← назад', 'Возврат в меню прибора.'), S('S3!', 'Удерживайте правую нижнюю клавишу', 'Подсветка погаснет.'), S('S3!', 'Удерживайте ещё раз', 'Подсветка включится.')], ok: m => m.light && top(m).id === 'online', result: () => 'Меню прибора открыто', src: 'HART375, 1.3, 3' });
  add(0, 'Нет ответа: мала нагрузка', '250 Ом', { net: { a: true, b: true, R: 100 } }, {
    slider: ohm, desc: 'HART-сигнал — небольшая переменная составляющая тока. На малом сопротивлении она не создаёт нужного напряжения.',
    math: 'Нагрузка в контуре 250–500 Ом.\nНа 100 Ом ток 4–20 мА есть, а связи нет.',
    steps: [digit(1, 'Online device'), S('wait', 'Дождитесь конца опроса', 'Адрес 0 не отвечает.', { until: m => top(m).k === 'msg' }), S('LT', '← к клавише Cancel', 'Искать другие адреса пока рано: проверим контур.'), S('ENT', '»» — отменить поиск', 'Вернёмся в главное меню.'), S('level', 'Поставьте нагрузку 250 Ом', 'Двигайте ползунок под графиком.', { to: 250 }), digit(1, 'Online device', 'Повторите опрос.'), S('wait', 'Дождитесь ответа прибора', 'Теперь связь появится.', { until: online })], ok: online, result: () => 'Связь есть при 250 Ом', src: 'HART375, 1.2, 5.1' });
  add(0, 'Найти прибор с адресом 5', '0–15', { net: { a: true, b: true }, dev: { addr: 5 } }, {
    desc: 'Если адрес не нулевой, автоматический опрос прибор не найдёт. Коммуникатор предложит перебрать адреса 1–15.',
    math: 'Ненулевой адрес → многоточечный режим.\nТок такого прибора зафиксирован, показания берут по HART.',
    steps: [digit(1, 'Online device'), S('wait', 'Дождитесь конца опроса', 'Адрес 0 свободен.', { until: m => top(m).k === 'msg' }), S('ENT', '»» — искать дальше', 'OK уже выделена.'), S('wait', 'Перебор адресов', 'Коммуникатор опрашивает 1, 2, 3…', { until: online })], ok: online, result: () => 'Прибор найден · адрес 5', src: 'HART375, 4.7.1' });
  add(0, 'Опросить один адрес', '3, 1', { net: { a: true, b: true }, dev: { addr: 12 } }, {
    desc: 'Когда адрес известен, быстрее опросить только его.', math: 'Главное меню → 3 Polling → 1 Single address.\nДопустимо 0–15.',
    steps: [digit(3, 'Polling'), digit(1, 'Single address'), ...clear, ...type('12'), S('RT', '→ к клавише Del', 'Возвращаемся к OK.'), S('RT', '→ к клавише OK', 'OK запустит опрос.'), S('ENT', '»» — опросить', 'Запрос уйдёт только на адрес 12.'), S('wait', 'Дождитесь ответа прибора', 'Откроется меню прибора.', { until: online })], ok: online, result: () => 'Прибор найден · адрес 12', src: 'HART375, 4.7.2' });
  add(1, 'Прочитать давление и ток', '1', ready, {
    desc: 'Экран показывает переменную процесса, процент шкалы и ток, который датчик должен выдавать.',
    math: '(5 − 0) / (10 − 0) = 50 %\nI = 4 + 16 × 0,5 = 12 мА\nAO — расчётное значение датчика. Реальный ток проверяют миллиамперметром.',
    steps: [digit(1, 'Process variables')], ok: m => top(m).k === 'pv', src: 'HART375, 1.4.1, 4.3' });
  add(1, 'Самопроверка датчика', '2, 1', ready, {
    desc: 'Команда запускает встроенную диагностику датчика и показывает результат.', math: 'Быстрый код: 2, 1.',
    steps: [digit(2, 'Diag/Service'), digit(1, 'Self test'), okay], ok: m => top(m).id === 'service', result: () => 'Self test passed', src: 'HART375, 4.4' });
  add(1, 'Проверить заряд батареи', 'main 2', ready, {
    desc: 'Заряд показывает главное меню. Из меню прибора туда возвращаются клавишей ←.', math: 'Питание: 3 элемента AA.\nПримерно через 10 минут без нажатий прибор выключается сам.',
    steps: [S('LT', '← в главное меню', 'Коммуникатор вышел из меню прибора.'), digit(2, 'Battery level')], ok: m => top(m).k === 'battery', result: m => 'Заряд ' + m.batt + ' %', src: 'HART375, 2.2, 4.1' });
  add(2, 'Сменить единицы на кПа', '4, 2, 1', ready, {
    desc: 'Меняются только единицы отображения. Пределы пересчитываются, ток остаётся прежним.', math: '1 бар = 100 кПа\n0…10 бар = 0…1000 кПа',
    steps: [...signal, digit(1, 'PV unit'), S('DN', '↓ на kPa', 'Выберите единицы.'), S('RT', '→ записать', 'Значение уйдёт в датчик.'), okay], ok: m => m.dev.unit === 'kPa', result: () => 'Единицы: кПа', src: 'HART375, 1.4.2' });
  add(2, 'Верхний предел 16 бар', '4, 2, 2', ready, {
    desc: 'URV — давление, при котором датчик выдаёт 20 мА. При том же давлении ток изменится.',
    math: 'Было: 5 / 10 = 50 % → 12 мА\nСтало: 5 / 16 = 31,25 % → 9 мА\nПеред записью переведите контур в ручной режим по регламенту.',
    steps: [...signal, digit(2, 'URV'), ...change('urv', '16')], ok: m => m.dev.urv === 16, result: () => '0–16 бар · 9,000 мА', src: 'HART375, 1.4.3' });
  add(2, 'Нижний предел 2 бар', '4, 2, 3', ready, {
    desc: 'LRV — давление, при котором датчик выдаёт 4 мА.', math: '(5 − 2) / (10 − 2) = 37,5 %\nI = 4 + 16 × 0,375 = 10 мА',
    steps: [...signal, digit(3, 'LRV'), ...change('lrv', '2')], ok: m => m.dev.lrv === 2, result: () => '2–10 бар · 10,000 мА', src: 'HART375, 1.4.4' });
  add(2, 'Демпфирование 2 с', '4, 2, 4', ready, {
    desc: 'Демпфирование сглаживает сигнал. После записи резко измените давление и посмотрите на график.', math: 'Фильтр первого порядка, τ = 2 с.\nЧерез 2 с пройдено 63 % скачка, через 10 с — 99 %.',
    steps: [...signal, digit(4, 'Damping'), ...change('damp', '2')], ok: m => m.dev.damp === 2, result: () => 'Демпфирование 2 с', src: 'HART375, 1.4.5' });
  add(2, 'Корень квадратный', '4, 2, 5', { ...ready, dev: { p: 2.5 } }, {
    desc: 'Для расхода по перепаду давления выход делают корнеизвлекающим. Корень должен считаться в одном месте: в датчике или в ПЛК.',
    math: '2,5 / 10 = 25 % шкалы\nЛинейная: 8 мА\nКорень: √0,25 = 50 % → 12 мА',
    steps: [...signal, digit(5, 'Transfer function'), S('DN', '↓ на Square root', 'Вторая строка списка.'), S('RT', '→ записать', 'Ток вырастет с 8 до 12 мА.'), okay], ok: m => m.dev.xfer === 1, result: () => '25 % перепада · 12,000 мА', src: 'HART375, табл. 1' });
  add(2, 'Ток при отказе', '4, 2, 6', ready, {
    desc: 'Датчик сообщает об отказе сенсора током за пределами шкалы. Направление должно совпадать с проектом.', math: 'На стенде: High — 21,75 мА, Low — 3,6 мА.\nУ своего датчика уровень смотрите в его РЭ. На некоторых моделях направление задают перемычкой.',
    steps: [...signal, digit(6, 'Alarm select'), S('DN', '↓ на Low', 'Вторая строка списка.'), S('RT', '→ записать', 'При отказе датчик выдаст низкий ток.'), okay], ok: m => m.dev.alarm === 1, result: () => 'Отказ: низкий ток', src: 'HART375, табл. 1' });
  add(2, 'Записать позицию PT-7A', '3, 4', ready, {
    desc: 'Буквы набирают в два нажатия: клавиша сдвига, затем клавиша с буквой.', math: 'P — левая на 6\nT — средняя на 1\nA — левая на 7\nВ поле Tag помещается 8 знаков.',
    steps: [digit(3, 'Basic setup'), digit(4, 'Tag'), ...change('tag', 'PT-7A')], ok: m => m.dev.tag === 'PT-7A', result: () => 'Позиция PT-7A', src: 'HART375, 3, табл. 1' });
  add(3, 'Проверка контура 12 мА', '2, 2', ready, {
    desc: 'Датчик временно выдаёт заданный ток независимо от давления. По нему сверяют вход ПЛК и всю линию.',
    math: '12 мА на 250 Ом → 3 В → 50 % на входе ПЛК.\nДо начала переведите контур в ручной режим по регламенту.',
    steps: [digit(2, 'Diag/Service'), digit(2, 'Loop test'), digit(1, '4 mA', 'Ток зафиксирован на 4 мА.'), digit(2, '20 mA', 'Ток зафиксирован на 20 мА.'), digit(3, 'Other'), ...type('12'), S('ENT', '»» — подать 12 мА', 'OK уже выделена.'), digit(4, 'End', 'Обязательно завершите проверку: датчик вернётся к измерению.')], ok: m => m.dev.fix == null, result: () => 'Датчик вернулся к измерению', src: 'HART375, 4.4' });
  add(3, 'Подстройка нуля', '2, 3, 3, 1', { ...ready, dev: { p: 0, bias: 0.12 } }, {
    desc: 'После монтажа датчик показывает 0,12 бар без давления. Подстройка нуля убирает сдвиг от положения.',
    math: '0,12 / 10 = 1,2 % → 4,192 мА\nНа входе должен быть настоящий ноль давления.\nВыполняет уполномоченный персонал. Порядок закрытия вентилей — по РЭ датчика и регламенту.',
    steps: [digit(1, 'Process variables', 'Сначала посмотрите на сдвиг.'), S('LT', '← назад', 'Возврат в меню прибора.'), digit(2, 'Diag/Service'), digit(3, 'Calibration'), digit(3, 'Sensor trim'), digit(1, 'Zero trim'), S('ENT', '»» — выполнить', 'Давление на стенде равно нулю.'), okay], ok: m => Math.abs(m.dev.p + m.dev.bias + m.dev.trim) < 1e-9, result: () => '0,000 бар · 4,000 мА', src: 'HART375, 1.4.7' });
  add(3, 'Подстройка тока 4 и 20 мА', '2, 3, 2', { ...ready, dev: { g: 1.005, o: 0.05 } }, {
    desc: 'Датчик считает, что выдаёт 4 и 20 мА, а образцовый миллиамперметр показывает 4,07 и 20,15. Показания прибора вводят в датчик.',
    math: 'Нужен образцовый миллиамперметр в разрыве петли.\nИнструкция: команду выполняют при выпуске или периодической калибровке, только с разрешения владельца прибора.\nПорядок ввода двух точек уточняйте в РЭ датчика.',
    steps: [digit(2, 'Diag/Service'), digit(3, 'Calibration'), digit(2, 'D/A trim', 'Датчик выдаст 4 мА. Показание миллиамперметра — под прибором.'), ...clear, ...type('4.07'), S('RT', '→ к клавише Del', 'Возвращаемся к OK.'), S('RT', '→ к клавише OK', 'OK отправит показание.'), S('ENT', '»» — отправить', 'Датчик перейдёт на 20 мА.'), ...clear, ...type('20.15'), S('RT', '→ к клавише Del', 'Возвращаемся к OK.'), S('RT', '→ к клавише OK', 'OK отправит показание.'), S('ENT', '»» — отправить', 'Датчик пересчитает выход.'), okay],
    ok: m => Math.abs(m.dev.g - 1) < 1e-6 && Math.abs(m.dev.o) < 1e-6, result: () => 'Выход совпал с образцовым', src: 'HART375, 1.4.6' });
  add(4, 'Обрыв петли', 'fault', ready, {
    desc: 'При обрыве пропадают и ток, и связь. Коммуникатор сообщит, что прибор не отвечает.', math: 'Ток 0 мА, а не 4 мА → обрыв или нет питания.\nПроверяют питание, провода, нагрузку, затем адрес.',
    steps: [digit(1, 'Process variables'), S('fault', 'Создайте обрыв', 'Ток упадёт до нуля.'), S('wait', 'Дождитесь потери связи', 'Коммуникатор заметит её при следующем запросе.', { until: m => top(m).k === 'msg' }), okay, S('fault', 'Восстановите цепь', 'Ток вернётся.'), digit(1, 'Online device', 'Подключитесь снова.'), S('wait', 'Дождитесь ответа прибора', 'Опрос адреса 0.', { until: online })], ok: online, result: () => 'Связь восстановлена', src: 'HART375, 5.1' });
  add(4, 'Отказ сенсора', '21,75 мА', { ...ready, net: { a: true, b: true, sensor: true } }, {
    desc: 'Ток выше шкалы не всегда означает высокое давление. Самопроверка показывает, что отказал сенсор.', math: '21,75 мА > 20,8 мА → сигнал отказа, а не измерение.\nНаправление задаёт Alarm select.',
    steps: [digit(1, 'Process variables', 'Сравните ток с верхней границей шкалы.'), S('LT', '← назад', 'Возврат в меню прибора.'), digit(2, 'Diag/Service'), digit(1, 'Self test'), okay], ok: m => top(m).id === 'service', result: () => 'Самопроверка: отказ сенсора', src: 'HART375, 4.4' });

  const api = { create, press, advance, screen, link, online, digital, real, percent, top, LETTERS, MENUS, GROUPS, LESSONS: L, UNITS, num };
  if (typeof module !== 'undefined') module.exports = api;
  else root.H375 = api;
})(globalThis);
