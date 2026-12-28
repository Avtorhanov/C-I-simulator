// Уроки AMS Trex по преобразователю температуры 644. Меню и порядок — РЭ 00809-0200-4728 ред. SF и AMS Trex User Guide (02.2023), см. pages644.js.
// Стенд: в термокарман вставлены два Pt100, 3 провода. Условия шагов проверяет модель core/temp/model.js.
const Trex644Lessons = (() => {
  const H = typeof TrexHookup !== 'undefined' ? TrexHookup : require('./hookup.js');
  const g = '7 · Преобразователь температуры 644';
  const near = (a, b, e = 0.02) => a != null && Math.abs(a - b) <= e;
  const ru = (x, n = 2) => x.toFixed(n).replace('.', ',');
  const CFG = ['rootconfig', 'manual'], RANGE = [...CFG, 'tao', 'tpv'];
  const GUIDED = ['rootconfig', 'guided'], SIM = ['rootservice', 'sim'], MAINT = ['rootservice', 'maint'], CAL = [...MAINT, 'tcal'], AOC = [...MAINT, 'taoc'];
  // Окна методов по порядку: шаг закрыт, когда метод дошёл до окна n или дальше
  const ORDER = { sensors: 'warn t1 w1 t2 w2 un ok back', hot: 'warn on pv ok back', drift: 'warn on lim mode ok back', cal: 'warn n act kind lo lov hi hiv ok back', ao: 'warn ref m4 m20 eq ok back', recall: 'n warn yes ok back', loop: 'warn set other fixed back', sim: 'warn n val run back', reset: 'warn yes run ok back' };
  const at = (k, n) => (c) => c.s.m?.k === k && ORDER[k].split(' ').indexOf(c.s.m.at) >= ORDER[k].split(' ').indexOf(n);
  // Путь внутри метода: ответы по окнам. Метод закрыли раньше времени — подсказка снова ведёт к его запуску
  const run = (k, nav, map = {}) => (c) => {
    if (c.s.m?.k !== k) return [...nav, 'm:' + k];
    const x = map[c.s.m.at];
    return (typeof x === 'function' ? x(c) : x) || ['mn'];
  };
  const page = (k) => (c) => c.page === k;
  const manual = { t: 'Предупредите оператора и переведите контур в ручной режим.', u: 'Trex напомнит об этом сам, но в ручной режим контур переводит только оператор.' };
  // Правки параметров: карандаш, значение, OK, затем Send и список изменений
  const edits = (list) => (c) => {
    const x = list.find(([, k, v]) => String(c.s.pend[k]) !== String(v));
    if (!x) return ['snd', 'sgo'];
    const [where, k, v, shown] = x;
    return [...where, 'e:' + k, ...(shown === undefined ? ['o:' + v] : ['#tv=' + shown, 'tok'])];
  };
  const fresh = (c, f, patch) => {
    const s = c.fresh(3, f);
    s.lid = false;
    if (patch) c.TempModel.write(s, patch);
    c.TempModel.settle(s);
    return s;
  };
  const amps = (c) => ru(c.loop.i);
  const lid = { t: 'Снимите крышку соединительной головки.', u: 'Во взрывоопасной зоне крышку под напряжением не снимают (РЭ, раздел «Предупреждения»).', path: (c) => (c.s.lid ? [] : ['rootmenu', 'disconnect', 'lid']), ok: (c) => c.s.lid && c.hooked };
  // Неисправность стенда: set — внести или снять. Когда она уже в нужном положении, шаг ждёт ответа прибора
  const fault = (k, set, on, t, u) => ({ t, u, path: (c) => (!!c.s.s[k[1] - 1].fault === set ? [] : ['rootmenu', 'faults', 'flt:' + k]), ok: on });
  const PT = ['mo:PT100_385'];
  const fix = run('sensors', GUIDED, { t1: PT, w1: ['mo:3'], t2: PT, w2: ['mo:3'], un: ['mo:C'] }),
    hot = run('hot', GUIDED, { on: ['mo:1'], pv: ['mo:FIRST'] }),
    drift = (v) => run('drift', GUIDED, { on: ['mo:1'], lim: ['#mv=3', 'mn'], mode: ['mo:' + v] }),
    levels = run('levels', [...CFG, 'tao', 'talm'], { set: ['mo:ROSEMOUNT'] }),
    loop = (v) => run('loop', SIM, { set: ['mo:' + v], other: ['#mv=12', 'mn'] }),
    sim = run('sim', SIM, { n: ['mo:1'], val: ['#mv=250', 'mn'] }),
    cal = run('cal', CAL, { n: ['mo:1'], act: ['mo:0'], kind: ['mo:2'], lov: ['#mv=0', 'mn'], hi: (c) => (c.s.T === 100 ? ['mn'] : ['#slider=100']), hiv: ['#mv=100', 'mn'] }),
    recall = run('recall', CAL, { n: ['mo:1'], yes: ['mo:1'] }),
    meter = (c) => ['#mv=' + c.loop.i.toFixed(2), 'mn'],
    ao = run('ao', AOC, { m4: meter, m20: meter, eq: ['mo:1'] });
  const LIST = [
    {
      id: 't-hook', t: 'Подключиться к таблетке', goal: 'Щупы на «+» и «−», поиск прибора',
      init: (c) => H.off(Object.assign(fresh(c), { lid: false })),
      steps: [
        lid,
        ...H.steps({
          red: 'Клеммы питания и HART — справа внизу, одна под другой. Крючок держится за выступ пластины у обода. Клеммы 1–6 сверху — входы датчиков.',
          black: 'Петлю питает шкаф, поэтому полярность щупов не важна (РЭ, с. 15).',
        }),
        { t: 'Trex нашёл прибор и открыл Overview. Какой ток при 120 °C и диапазоне 0–300 °C?', u: 'I = 4 + 16 × (T − LRV) / (URV − LRV).', ask: { o: ['8,00 мА', '10,40 мА', '12,00 мА'], a: 1, no: '120 / 300 = 0,4 шкалы: 4 + 16 × 0,4.' } },
        { t: 'Щуп ошибочно поставили на клемму 3. Что покажет Trex?', ask: { o: ['No Communications', 'Температуру датчика', 'HART Detected'], a: 0, no: 'Клеммы 1–6 — это входы датчиков. Напряжения петли и связи HART на них нет.' } },
      ],
      end: 'Связь возможна в любой точке петли, если между щупами и источником не меньше 250 Ом.',
    },
    {
      id: 't-bench', t: 'Запитать таблетку от Trex', goal: 'Проверка на столе без внешнего источника',
      init: (c) => {
        const s = H.off(fresh(c));
        c.P[3].ext = false;
        s.lid = true;
      },
      steps: [
        { t: 'Таблетка на столе, источника нет. Поставьте провода в гнёзда HART + pwr.', u: 'Эти гнёзда питают прибор, резистор 167 Ом уже внутри Trex.', path: ['rootmenu', 'disconnect', 'jack:pwr'], ok: (c) => c.p.wires === 'pwr' },
        { t: 'Красный щуп — на «+».', u: 'Когда питает Trex, полярность обязательна (РЭ, с. 77).', path: ['rootmenu', 'disconnect', 'lead:red', 'pin:plus'], ok: (c) => c.s.leads.red === 'plus' },
        { t: 'Чёрный щуп — на «−».', path: ['rootmenu', 'disconnect', 'lead:black', 'pin:minus'], ok: (c) => c.s.leads.black === 'minus' },
        { t: 'Напряжения на клеммах нет. Нажмите HART.', path: ['online'], ok: (c) => c.page === 'wiz' || c.s.online },
        { t: 'Trex спрашивает, подать ли питание. Ответьте Yes.', path: ['online', 'wz:yes'], ok: (c) => c.s.wiz?.q === 'kind' || c.s.online },
        { t: 'Питаем датчик: Transmitter.', u: 'Для позиционера Trex даёт другой режим.', path: ['online', 'wz:yes', 'wz:tx'], ok: (c) => c.s.wiz?.q === 'poll' || c.s.online },
        { t: 'Адрес прибора 0, менять опрос не нужно: No.', path: ['online', 'wz:yes', 'wz:tx', 'wz:no'], ok: (c) => c.s.online && c.p.on },
        { t: 'Прибор запустился и отвечает. Закончите: Menu → Disconnect.', u: 'При выходе Trex снимает питание с прибора.', path: ['rootmenu', 'disconnect'], ok: (c) => !c.p.on && !c.s.online },
      ],
      end: 'Если на клеммах уже есть напряжение петли, Trex откажется подавать питание.',
    },
    {
      id: 't-tag', t: 'Обзор и проверка тега', goal: 'Overview, Identification, версии',
      init: (c) => fresh(c),
      steps: [
        { t: 'На Overview откройте More.', u: 'Здесь состояние, показания датчиков, ток и пределы диапазона.', path: ['rootoverview', 'more'], ok: page('more') },
        { t: 'Device Information → Identification.', path: ['rootoverview', 'more', 'id', 'tident'], ok: page('tident') },
        { t: 'На бирке 10-TT-105. Тот ли это прибор?', u: 'Tag вмещает 8 знаков, Long Tag — 32.', ask: { o: ['Да, теги совпадают', 'Нет, это другой прибор'], a: 0, no: 'Сравните бирку с полями Tag и Long Tag.' } },
        { t: 'Вернитесь и откройте Alarm Type and Security.', path: (c) => ['rootoverview', 'more', 'id', ...(c.page === 'tident' ? ['back'] : []), 'tats'], ok: page('tats') },
        { t: 'Куда уйдёт ток при отказе датчика?', ask: { o: ['Вниз, 3,6 мА', 'Вверх, 21,0 мА', 'Останется прежним'], a: 1, no: 'Alarm Direction: High, High Alarm 21.00 mA.' } },
      ],
      end: 'Тег проверяют до любой записи, иначе можно перенастроить чужой прибор.',
    },
    {
      id: 't-on', t: 'Включить второй датчик', goal: 'Sensor 2: тип, провода, проверка',
      init: (c) => fresh(c, null, { s2: { on: false } }),
      steps: [
        manual,
        { t: 'Configure → Manual Setup → Sensor 2.', u: 'Статус Not Used: вход выключен, хотя датчик на клеммах 4–6 подключён.', path: [...CFG, 'ts2'], ok: page('ts2') },
        { t: 'Откройте Sensor 2 Type и выберите Pt 100 α=.00385.', u: 'Тип указан на бирке: 2 × Pt100.', path: edits([[[...CFG, 'ts2'], 'type2', 'PT100_385']]), ok: (c) => c.s.pend.type2 === 'PT100_385' || c.s.s[1].on },
        { t: 'Жёлтая строка ещё не записана. Проверьте Sensor 2 Connection: 3-Wire. Нажмите Send.', path: ['snd'], ok: (c) => c.page === 'tsend' || c.s.s[1].on },
        { t: 'Прочитайте список изменений и подтвердите: Send.', u: 'Discard отменит правки, Cancel вернёт на страницу.', path: edits([[[...CFG, 'ts2'], 'type2', 'PT100_385']]), ok: (c) => c.s.s[1].on },
        { t: (c) => 'Датчик 2 включён: ' + (c.s.f.S2 == null ? '—' : ru(c.s.f.S2, 1)) + ' °C. Датчик 1 показывает ' + (c.s.f.S1 == null ? '—' : ru(c.s.f.S1, 1)) + '. Всё верно?', ask: { o: ['Да, показания совпадают', 'Нет, есть обрыв'], a: 0, no: 'Смотрите Sensor 2 Temp и Sensor 2 Status.' } },
      ],
      end: 'Если датчик не подключён, после записи появится Sensor 2 Open.',
    },
    {
      id: 't-off', t: 'Выключить датчик', goal: 'Not Used и отказ, если вход занят в PV',
      init: (c) => fresh(c, null, { pv: 'AVG' }),
      steps: [
        manual,
        { t: 'Датчик 2 снимают в поверку. В Sensor 2 Type выберите Not Used.', path: edits([[[...CFG, 'ts2'], 'type2', 'OFF']]), ok: (c) => c.s.pend.type2 === 'OFF' || !c.s.s[1].on },
        { t: 'Отправьте изменение: Send, затем ещё раз Send.', path: edits([[[...CFG, 'ts2'], 'type2', 'OFF']]), ok: (c) => !!c.s.no || !c.s.s[1].on },
        { t: 'Почему прибор отказал?', u: 'PV сейчас — среднее двух датчиков.', ask: { o: ['PV считается с этого входа', 'Прибор неисправен', 'Включена защита записи'], a: 0, no: 'Прочитайте причину на экране.' } },
        { t: 'Сделайте PV равной Sensor 1.', path: edits([[RANGE, 'pv', 'S1']]), ok: (c) => c.s.pend.pv === 'S1' || c.s.pv === 'S1' },
        { t: 'Отправьте оба изменения вместе.', path: edits([[RANGE, 'pv', 'S1'], [[...CFG, 'ts2'], 'type2', 'OFF']]), ok: (c) => !c.s.s[1].on && c.s.pv === 'S1' },
      ],
      end: 'Выключенный вход не опрашивается, поэтому снятый датчик не вызовет аварию.',
    },
    {
      id: 't-guided', t: 'Configure Sensors по шагам', goal: 'Мастер Guided Setup исправляет неверный тип',
      init: (c) => fresh(c, null, { s1: { type: 'PT200_385', wires: 3 } }),
      steps: [
        { t: 'Датчик 1 показывает намного меньше датчика 2. В чём дело?', u: 'Service Tools → Variables: на входе 1 те же омы, что на входе 2.', path: ['rootservice', 'vars'], ok: page('vars') },
        { t: 'Configure → Guided Setup → Configure Sensors.', u: 'Мастер сам проведёт по обоим датчикам.', path: fix, ok: (c) => c.s.m?.k === 'sensors' },
        { t: 'Прочитайте предупреждение и нажмите Next.', path: fix, ok: at('sensors', 't1') },
        { t: 'Sensor 1 Type: на бирке Pt100 α=.00385.', path: fix, ok: at('sensors', 'w1') },
        { t: 'Sensor 1 Connection: 3-Wire.', path: fix, ok: at('sensors', 't2') },
        { t: 'Sensor 2 Type: тоже Pt100.', path: fix, ok: at('sensors', 'w2') },
        { t: 'Sensor 2 Connection: 3-Wire.', path: fix, ok: at('sensors', 'un') },
        { t: 'Единицы: °C.', path: fix, ok: (c) => at('sensors', 'ok')(c) || at('sensors', 'back')(c) },
        { t: 'Датчики совпали. Завершите мастер: Next, Next.', path: fix, ok: (c) => !c.s.m && c.s.s[0].type === 'PT100_385' },
      ],
      end: 'Неверный тип даёт правдоподобное, но ложное показание. Прибор такую ошибку не заметит.',
    },
    {
      id: 't-wires', t: 'Два, три или четыре провода', goal: 'Сопротивление кабеля и схема подключения',
      init: (c) => {
        const s = fresh(c, null, { s1: { wires: 2 } });
        s.s[0].lead = [2, 2, 2];
        c.TempModel.settle(s);
      },
      steps: [
        { t: (c) => 'Датчик 1 показывает ' + ru(c.s.f.S1, 1) + ' °C, датчик 2 — ' + ru(c.s.f.S2, 1) + ' °C. Откройте Sensor 1.', u: 'Оба датчика стоят в одной гильзе.', path: [...CFG, 'ts1'], ok: page('ts1') },
        { t: 'Почему датчик 1 завышает?', u: 'Sensor 1 Connection: 2-Wire, каждый провод 2 Ом.', ask: { o: ['Прибор прибавил сопротивление проводов', 'Датчик сломан', 'Неверный диапазон'], a: 0, no: 'По двум проводам прибор меряет датчик вместе с кабелем: 4 Ом — это около 10 °C.' } },
        manual,
        { t: 'Датчик подключён тремя проводами. Поставьте 3-Wire и отправьте.', u: 'По третьему проводу прибор вычитает сопротивление кабеля.', path: edits([[[...CFG, 'ts1'], 'wires1', '3']]), ok: (c) => +c.s.s[0].wires === 3 },
        { t: 'Попробуйте записать 4-Wire.', path: edits([[[...CFG, 'ts1'], 'wires1', '4']]), ok: (c) => !!c.s.no },
        { t: 'Четыре провода занимают клеммы 1–4, а датчик 2 — клеммы 4–6. Отмените правку: Discard.', path: ['snd', 'sdrop'], ok: (c) => !Object.keys(c.s.pend).length },
      ],
      end: 'Когда проводов только два, их сопротивление вводят в 2-Wire Offset.',
    },
    {
      id: 't-range', t: 'Диапазон и единицы', goal: 'URV 200 °C, единицы K и обратно',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Analog Output → PV Configuration. Впишите Upper Range Value 200.', path: edits([[RANGE, 'urv', 200, '200']]), ok: (c) => c.s.pend.urv === 200 || c.s.urv === 200 },
        { t: 'Отправьте изменение.', path: edits([[RANGE, 'urv', 200, '200']]), ok: (c) => c.s.urv === 200 },
        { t: 'Какой ток теперь при 120 °C?', ask: { o: ['10,40 мА', '13,60 мА', '16,00 мА'], a: 1, no: '120 / 200 = 0,6 шкалы: 4 + 16 × 0,6.' } },
        { t: 'Поменяйте Engineering Units на K.', path: edits([[[...CFG, 'ts1'], 'unit', 'K']]), ok: (c) => c.s.unit === 'K' },
        { t: 'Изменился ли ток?', ask: { o: ['Нет, пределы пересчитаны вместе с единицами', 'Да, вырос на 273 К'], a: 0, no: 'Сравните ток до и после: прибор перевёл и показание, и пределы.' } },
        { t: 'Верните °C.', path: edits([[[...CFG, 'ts1'], 'unit', 'C']]), ok: (c) => c.s.unit === 'C' },
      ],
      end: 'Ту же шкалу ставят на входе РСУ, иначе показание будет неверным.',
    },
    {
      id: 't-damp', t: 'Демпфирование', goal: 'Сгладить шум и увидеть запаздывание',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Sensor 1 и поставьте Damping 10 с.', u: 'Допустимо 1–32 с, с завода 5 с.', path: edits([[[...CFG, 'ts1'], 'damp1', 10, '10']]), ok: (c) => c.s.s[0].damp === 10 },
        { t: 'Service Tools → Trends → Sensor 1.', path: ['rootservice', 'trend'], ok: page('trend') },
        { t: 'Поднимите температуру процесса до 200 °C и следите за графиком.', path: ['#slider=200'], ok: (c) => c.s.T === 200 && c.s.f.S1 > 140 },
        { t: 'Что будет, если поставить 32 с?', ask: { o: ['Показание станет ровнее, но медленнее', 'Показание станет точнее', 'Ток уйдёт в аварию'], a: 0, no: 'Демпфирование не меняет точность, оно только растягивает ответ во времени.' } },
        { t: 'Верните 5 с.', path: edits([[[...CFG, 'ts1'], 'damp1', 5, '5']]), ok: (c) => c.s.s[0].damp === 5 },
      ],
      end: 'Для блокировок большое демпфирование опасно: прибор поздно увидит перегрев.',
    },
    {
      id: 't-calc', t: 'Среднее, разность, первый исправный', goal: 'Какая величина управляет током',
      init: (c) => {
        const s = fresh(c);
        s.s[1].real.R0 = 101.1;
        c.TempModel.settle(s);
      },
      steps: [
        { t: 'Manual Setup → Calculated Output.', u: 'Прибор считает эти величины сам, когда включены оба датчика.', path: [...CFG, 'tcalc'], ok: page('tcalc') },
        manual,
        { t: 'Сделайте PV средней температурой и отправьте.', path: edits([[RANGE, 'pv', 'AVG']]), ok: (c) => c.s.pv === 'AVG' },
        { t: (c) => 'Датчики: ' + ru(c.s.f.S1, 1) + ' и ' + ru(c.s.f.S2, 1) + ' °C, PV ' + ru(c.s.f.PV ?? 0, 1) + '. Что будет с током, если один датчик откажет?', ask: { o: ['Уйдёт на уровень аварии', 'Останется по второму датчику'], a: 0, no: 'Среднее считать не из чего. По второму датчику прибор продолжит работать только с Hot Backup.' } },
        { t: 'Теперь PV — разность. Диапазон −10…10. Отправьте три изменения вместе.', u: 'Разность: датчик 1 минус датчик 2. Нуль окажется на 12 мА.', path: edits([[RANGE, 'pv', 'DIFF'], [RANGE, 'lrv', -10, '-10'], [RANGE, 'urv', 10, '10']]), ok: (c) => c.s.pv === 'DIFF' && c.s.lrv === -10 && c.s.urv === 10 },
        { t: 'Верните рабочую схему: First Good, 0–300 °C.', u: 'First Good — показание датчика 1, а при его отказе датчика 2.', path: edits([[RANGE, 'pv', 'FIRST'], [RANGE, 'lrv', 0, '0'], [RANGE, 'urv', 300, '300']]), ok: (c) => c.s.pv === 'FIRST' && c.s.lrv === 0 && c.s.urv === 300 },
      ],
      end: 'Остальные величины РСУ читает по HART: Manual Setup → HART → Variable Mapping.',
    },
    {
      id: 't-hot', t: 'Hot Backup: резерв датчика', goal: 'Обрыв датчика 1 без скачка тока',
      init: (c) => fresh(c),
      steps: [
        { t: 'Guided Setup → Config Hot Backup.', path: hot, ok: (c) => c.s.m?.k === 'hot' },
        { t: 'Прочитайте предупреждение, затем Enable.', path: hot, ok: at('hot', 'pv') },
        { t: 'PV: First Good Temperature.', path: hot, ok: (c) => c.s.backup },
        { t: 'Завершите: Next, Next.', path: hot, ok: (c) => !c.s.m },
        fault('s1open', true, (c) => c.s.s[0].fault === 'open' && c.s.hot, 'Проверьте резерв: внесите обрыв датчика 1.', 'На объекте для проверки отсоединяют провод датчика 1 при выведенном контуре.'),
        { t: (c) => 'Ток ' + amps(c) + ' мА. Откройте Active Alerts.', path: ['rootservice', 'alerts'], ok: page('alerts') },
        { t: 'Что произошло?', ask: { o: ['Выход идёт с датчика 2, авария не сработала', 'Ток ушёл на 21 мА', 'Прибор остановился'], a: 0, no: 'Hot Backup Active: ток держится, а сообщение о датчике 1 приходит по HART.' } },
        fault('s1open', false, (c) => !c.s.s[0].fault, 'Датчик 1 починили: снимите неисправность.'),
        { t: 'Прибор всё ещё на датчике 2. Сбросьте Hot Backup.', u: 'Сам он не вернётся: нужен сброс или перезапуск питания (РЭ, с. 31).', path: [...CFG, 'tdiag', 'thot', 'hbreset'], ok: (c) => !c.s.hot },
      ],
      end: 'После ремонта всегда сбрасывайте Hot Backup, иначе резерва уже нет.',
    },
    {
      id: 't-drift', t: 'Sensor Drift Alert', goal: 'Сообщение и авария, когда датчики расходятся',
      init: (c) => fresh(c),
      steps: [
        { t: 'Guided Setup → Config Drift Alert.', path: drift('WARN'), ok: (c) => c.s.m?.k === 'drift' },
        { t: 'Next, затем Enable.', path: drift('WARN'), ok: at('drift', 'lim') },
        { t: 'Limit 3 °C, Enter.', u: 'Больше 1 °C: малый порог даст ложные сообщения.', path: drift('WARN'), ok: at('drift', 'mode') },
        { t: 'Тип Warning: только сообщение.', path: drift('WARN'), ok: (c) => c.s.drift.on && c.s.drift.mode === 'WARN' },
        { t: 'Завершите метод.', path: drift('WARN'), ok: (c) => !c.s.m },
        fault('s2drift', true, (c) => c.s.s[1].fault === 'drift', 'Датчик 2 стареет: внесите уход на 6 °C.'),
        { t: 'Подождите, пока разность превысит 3 °C, и откройте Active Alerts.', path: ['rootservice', 'alerts'], ok: (c) => c.page === 'alerts' && c.s.f.DIFF < -3 },
        { t: 'Ток изменился?', ask: { o: ['Нет, в режиме Warning ток следует за PV', 'Да, ушёл в аварию'], a: 0, no: 'Warning — только сообщение. В аварию ток уводит тип Alarm.' } },
        { t: 'Переключите тип на Alarm и посмотрите на ток.', path: drift('ALARM'), ok: (c) => c.s.drift.mode === 'ALARM' && c.loop.i > 20.9 },
        { t: 'Закончите метод.', path: drift('ALARM'), ok: (c) => !c.s.m },
        fault('s2drift', false, (c) => !c.s.s[1].fault && c.loop.i < 20, 'Датчик 2 заменили: снимите неисправность. Ток вернулся.'),
      ],
      end: 'Alarm выбирают там, где неверное показание опаснее останова.',
    },
    {
      id: 't-alarm', t: 'Уровень аварии и переключатель H / L', goal: 'Уровни Rosemount, авария вниз, проверка обрывом',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Analog Output → Alarm/Sat Levels → Config Alarm/Sat Levels.', u: 'Сейчас стоят уровни NAMUR: 3,6 и 21,0 мА.', path: levels, ok: (c) => c.s.m?.k === 'levels' },
        { t: 'Next, затем Rosemount Standard.', path: levels, ok: (c) => c.s.levels.hiA === 21.75 },
        { t: 'Завершите метод.', path: (c) => (c.s.m ? ['mn'] : []), ok: (c) => !c.s.m },
        { t: 'Направление аварии меняют на таблетке. Отключите питание 24 В.', u: 'Порядок из краткого руководства: контур в ручной, снять питание, переставить переключатель, подать питание.', path: ['rootmenu', 'app', 'lext'], ok: (c) => !c.p.ext },
        { t: 'Вернитесь и снимите крышку головки.', path: (c) => (c.s.lid ? [] : ['back', 'lid']), ok: (c) => c.s.lid && c.hooked },
        { t: 'Переставьте переключатель на L.', u: 'Он внизу слева, подписи L и H отлиты на корпусе.', path: ['back', 'dip'], ok: (c) => c.s.alarm === 'L' },
        { t: 'Подайте питание 24 В.', path: ['app', 'lext'], ok: (c) => c.p.ext },
        { t: 'Прибор запускается 5 с. Подключитесь: HART.', path: (c) => (c.page === 'app' ? ['back'] : c.s.boot > 0 ? [] : ['online']), ok: (c) => c.s.online },
        fault('s1open', true, (c) => near(c.loop.i, 3.75, 0.02), 'Проверьте: внесите обрыв датчика 1. Ток должен стать 3,75 мА.'),
        fault('s1open', false, (c) => !c.s.s[0].fault && c.loop.i > 4, 'Снимите неисправность, закройте крышку и сообщите оператору.'),
      ],
      end: 'Вход РСУ должен принимать именно эти уровни за отказ, иначе вместо аварии он покажет температуру ниже шкалы.',
    },
    {
      id: 't-loop', t: 'Loop Test', goal: '4, 20 и 12 мА без изменения температуры',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Service Tools → Simulate → Perform Loop Test.', path: loop('4'), ok: (c) => c.s.m?.k === 'loop' },
        { t: 'Trex напоминает вывести контур из автоматики. Next.', path: loop('4'), ok: at('loop', 'set') },
        { t: 'Выберите 4 mA.', path: loop('4'), ok: (c) => c.s.fix === 4 },
        { t: (c) => 'В петле ' + amps(c) + ' мА. Что должна показать РСУ?', ask: { o: ['0 % шкалы', '100 % шкалы', 'Аварию'], a: 0, no: '4 мА — нижний предел диапазона.' } },
        { t: 'Next, затем 20 mA.', path: loop('20'), ok: (c) => c.s.fix === 20 },
        { t: 'Next → Other. Задайте 12 мА.', u: 'Средняя точка покажет нелинейность входа РСУ.', path: loop('x'), ok: (c) => c.s.fix === 12 },
        { t: 'Next → End. Выход снова следует за температурой.', path: loop('end'), ok: (c) => c.s.fix === null && (!c.s.m || c.s.m.at === 'back') },
        { t: 'Контур можно вернуть в автоматику: Next.', path: (c) => (c.s.m ? ['mn'] : []), ok: (c) => !c.s.m },
      ],
      end: 'Уровень аварии проверяют так же: Other, 21,0 или 3,6 мА.',
    },
    {
      id: 't-sim', t: 'Имитация датчика', goal: 'Весь путь до РСУ без нагрева',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Service Tools → Simulate → Device Variables.', u: 'Есть только в HART 7. Меняется не ток, а показание датчика.', path: sim, ok: (c) => c.s.m?.k === 'sim' },
        { t: 'Next, затем Sensor 1.', path: sim, ok: at('sim', 'val') },
        { t: 'Введите 250 °C.', path: sim, ok: (c) => c.s.sim[0] === 250 },
        { t: (c) => 'PV ' + ru(c.s.f.PV ?? 0, 0) + ' °C, ток ' + amps(c) + ' мА. Чем это отличается от Loop Test?', ask: { o: ['Проверяется и HART, и расчёт тока', 'Ничем', 'Датчик нагревается'], a: 0, no: 'Loop Test задаёт только ток. Имитация проходит через весь расчёт прибора.' } },
        { t: 'Завершите имитацию: Next, Next.', path: (c) => (c.s.m ? ['mn'] : []), ok: (c) => !c.s.m && c.s.sim[0] === null },
      ],
      end: 'Пока имитация включена, прибор сообщает Simulation Active.',
    },
    {
      id: 't-trim', t: 'Калибровка датчика по двум точкам', goal: 'Sensor trim в термостате: 0 и 100 °C',
      init: (c) => {
        const s = fresh(c, ['s1err', 'bench'], { s1: { damp: 1 } });
        s.T = 0;
        s.s[0].body = s.s[1].body = 0;
        c.TempModel.settle(s);
      },
      steps: [
        { t: (c) => 'Датчики в термостате. Эталон ' + ru(c.s.T, 1) + ' °C, датчик 1 показывает ' + ru(c.s.f.S1 ?? 0, 2) + '. Откройте Calibrate Sensors.', u: 'На термостате время нагрева сжато.', path: cal, ok: (c) => c.s.m?.k === 'cal' },
        { t: 'Next → Sensor 1.', path: cal, ok: at('cal', 'act') },
        { t: 'Активный калибратор? No: к клеммам подключён сам датчик.', path: cal, ok: at('cal', 'kind') },
        { t: 'Two-Point Trim.', u: 'Одна точка исправит только сдвиг.', path: cal, ok: at('cal', 'lo') },
        { t: 'Показание ровное. Next.', path: cal, ok: at('cal', 'lov') },
        { t: 'Введите температуру эталона: 0.', path: cal, ok: at('cal', 'hi') },
        { t: 'Нагрейте термостат до 100 °C и дождитесь ровного показания.', path: ['#slider=100'], ok: (c) => c.s.T === 100 && c.s.raw[0].v > 95 && near(c.s.f.S1, c.s.raw[0].v, 0.05) },
        { t: 'Next.', path: cal, ok: at('cal', 'hiv') },
        { t: 'Введите 100.', path: cal, ok: at('cal', 'ok') },
        { t: (c) => 'Датчик 1 показывает ' + ru(c.s.f.S1 ?? 0, 2) + ' °C. Завершите метод.', path: cal, ok: (c) => !c.s.m && near(c.s.f.S1, c.s.T, 0.15) },
      ],
      end: 'Точку далеко от показания прибор не примет и сообщит Calibration Error.',
    },
    {
      id: 't-recall', t: 'Вернуть заводскую калибровку', goal: 'Restore Factory Cal после ошибочной подстройки',
      init: (c) => {
        const s = fresh(c);
        s.s[0].trim = { z: 6, g: 1 };
        c.TempModel.settle(s);
      },
      steps: [
        { t: (c) => 'Датчик 1 показывает ' + ru(c.s.f.S1, 1) + ' °C, датчик 2 — ' + ru(c.s.f.S2, 1) + '. Откройте Sensor Calibration.', path: ['rootservice', 'maint', 'tcal'], ok: page('tcal') },
        { t: 'Что не так?', ask: { o: ['Датчик 1 сдвинут подстройкой на +6 °C', 'Обрыв датчика 1', 'Неверный диапазон'], a: 0, no: 'Смотрите строку «Подстройка датчика 1».' } },
        { t: 'Restore Factory Cal → Sensor 1.', path: recall, ok: at('recall', 'warn') },
        { t: 'Next, затем Yes.', path: recall, ok: (c) => near(c.s.s[0].trim.z, 0, 1e-6) },
        { t: 'Показания сошлись. Завершите метод.', path: (c) => (c.s.m ? ['mn'] : []), ok: (c) => !c.s.m },
      ],
      end: 'После возврата проверьте датчик по эталону: своя погрешность у него осталась.',
    },
    {
      id: 't-dac', t: 'Подстройка токового выхода', goal: 'Analog Trim по эталонному миллиамперметру',
      init: (c) => fresh(c, 'dac'),
      steps: [
        manual,
        { t: 'Прибор считает 10,40 мА, а в петле другое число. Maintenance → Analog Calibration → Analog Trim.', path: ao, ok: (c) => c.s.m?.k === 'ao' },
        { t: 'Next. Включите эталонный миллиамперметр в петлю и снова Next.', path: ao, ok: at('ao', 'm4') },
        { t: (c) => 'Эталон показывает ' + amps(c) + ' мА. Впишите это число.', u: 'Вводят показание эталона, а не 4,00.', path: ao, ok: at('ao', 'm20') },
        { t: (c) => 'Теперь 20 мА, эталон ' + amps(c) + '. Впишите.', path: ao, ok: at('ao', 'eq') },
        { t: (c) => 'Эталон: ' + amps(c) + ' мА. Совпало? Yes.', path: ao, ok: (c) => c.s.m?.d.eq === 1 },
        { t: (c) => 'Вторая точка: ' + amps(c) + ' мА. Yes.', path: ao, ok: at('ao', 'ok') },
        { t: 'Завершите метод и сообщите оператору.', path: ao, ok: (c) => !c.s.m && c.s.fix === null && near(c.loop.i, 10.4) },
      ],
      end: 'Если эталон вольтметр на резисторе, берут Scaled Trim и вводят вольты.',
    },
    {
      id: 't-write', t: 'Тег, описание и защита записи', goal: 'Tag, Write Protect, HART Lock',
      init: (c) => fresh(c),
      steps: [
        { t: 'Device → Device Information. Запишите Tag 10TT205.', path: edits([[[...CFG, 'tdev', 'tdinfo'], 'tag', '10TT205', '10TT205']]), ok: (c) => c.s.tag === '10TT205' },
        { t: 'Запишите Description: REACTOR TOP.', u: 'До 16 знаков, заглавные латинские буквы.', path: edits([[[...CFG, 'tdev', 'tdinfo'], 'desc', 'REACTOR TOP', 'REACTOR TOP']]), ok: (c) => c.s.descriptor === 'REACTOR TOP' },
        { t: 'Security → Software Write Protect: On.', path: edits([[[...CFG, 'tsec'], 'wp', 'true']]), ok: (c) => c.s.ex.wp },
        { t: 'Попробуйте поменять Damping датчика 1 на 8 с.', path: edits([[[...CFG, 'ts1'], 'damp1', 8, '8']]), ok: (c) => !!c.s.no },
        { t: 'Прибор отклонил запись. Discard.', path: ['snd', 'sdrop'], ok: (c) => !Object.keys(c.s.pend).length },
        { t: 'Снимите Write Protect.', path: edits([[[...CFG, 'tsec'], 'wp', 'false']]), ok: (c) => !c.s.ex.wp },
        { t: 'Включите HART Lock.', u: 'Блокирует запись от любого коммуникатора и системы. Есть только в HART 7.', path: [...CFG, 'tsec', 'm:lock', 'mo:1'], ok: (c) => c.s.lock },
        { t: 'Next. Затем снимите блокировку тем же методом.', path: [...CFG, 'tsec', 'm:lock', 'mn', 'mo:1'], ok: (c) => !c.s.lock },
        { t: 'Закончите: Next.', path: ['mn'], ok: (c) => !c.s.m },
      ],
      end: 'Loop Test и просмотр работают и с защитой, запись настройки — нет.',
    },
    {
      id: 't-open', t: 'Обрыв датчика: найти и устранить', goal: 'Alerts, Variables, уровень аварии',
      init: (c) => {
        const s = fresh(c, 's1open');
        c.TempModel.step(s, 3);
      },
      steps: [
        { t: (c) => 'РСУ показывает отказ, в петле ' + amps(c) + ' мА. Откройте Active Alerts.', path: ['rootservice', 'alerts'], ok: page('alerts') },
        { t: 'Что говорит прибор?', ask: { o: ['Sensor 1 Open', 'Analog Output Saturated', 'Terminal Temp Failure'], a: 0, no: 'Смотрите раздел Failed.' } },
        { t: 'Откройте Variables: какой вход без показания?', path: ['rootservice', 'vars'], ok: page('vars') },
        { t: 'Что проверить первым?', ask: { o: ['Провода на клеммах 1–3', 'Блок питания', 'Диапазон 4–20 мА'], a: 0, no: 'Ток аварии и связь есть, значит питание исправно. РЭ, с. 104: сначала подключение датчика, затем сам датчик.' } },
        fault('s1open', false, (c) => !c.s.s[0].fault && c.s.f.S1 != null, 'Провод затянут. Снимите неисправность.'),
        { t: 'Проверьте, что сообщений больше нет.', path: ['rootservice', 'alerts'], ok: (c) => c.page === 'alerts' && !c.TempModel.read(c.s).alerts.length },
      ],
      end: 'Ток 21,0 мА — авария прибора, 20,5 мА — температура выше шкалы. Это разные причины.',
    },
    {
      id: 't-hart', t: 'Переменные HART, Burst, минимумы', goal: 'Variable Mapping, Burst, Min/Max, Processor Reset',
      init: (c) => {
        const s = fresh(c);
        Object.assign(s.track.max, { S1: 186, S2: 185 });
        Object.assign(s.track.min, { S1: 14, S2: 14 });
      },
      steps: [
        { t: 'HART → Variable Mapping. Second Variable — Sensor 2.', path: edits([[[...CFG, 'thart', 'tmap'], 'SV', 'S2']]), ok: (c) => c.s.map.SV === 'S2' },
        { t: 'HART → Burst Mode Config. Burst Message 1: On.', u: 'Прибор начнёт сам передавать значения без запроса.', path: edits([[[...CFG, 'thart', 'tburst'], 'burst', 'true']]), ok: (c) => c.s.ex.burst },
        { t: 'Выключите Burst.', path: edits([[[...CFG, 'thart', 'tburst'], 'burst', 'false']]), ok: (c) => !c.s.ex.burst },
        { t: 'Service Tools → Maintenance → Min/Max Tracking.', path: ['rootservice', 'maint', 'tmm'], ok: page('tmm') },
        { t: 'Был заброс до 186 °C. Запишите его и сбросьте минимумы и максимумы.', path: ['rootservice', 'maint', 'tmm', 'mmreset'], ok: (c) => c.s.track.max.S1 < 150 },
        { t: 'Перезапустите процессор: Maintenance → Reset/Restore → Processor Reset.', u: 'На время запуска ток уходит вниз, поэтому контур заранее в ручном режиме.', path: run('reset', [...MAINT, 'treset'], { yes: ['mo:1'] }), ok: at('reset', 'run') },
        { t: 'Дождитесь запуска и завершите метод.', path: (c) => (c.s.boot > 0 || !c.s.m ? [] : ['mn']), ok: (c) => !c.s.m && !c.s.boot },
      ],
      end: 'Настройка после перезапуска сохраняется, а фиксация тока, имитация и Hot Backup снимаются.',
    },
  ];
  return LIST.map((l) => ({ g, ...l }));
})();
if (typeof module !== 'undefined') module.exports = Trex644Lessons;
