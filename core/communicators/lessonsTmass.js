// Уроки AMS Trex по тепловому расходомеру t-mass 300. Меню и коды — РЭ F 300 BA01992D (английские названия, как на Trex) и I 300 BA01993D (русские), экран — см. pagesTmass.js.
// Названия пунктов на Trex английские, поэтому в тексте шага рядом стоит перевод.
// Стенд: труба DN150, воздух 6 бар абс., 25 °C, шкала 0…4000 кг/ч. Условия шагов проверяет модель core/flow/model.js.
const TrexTmassLessons = (() => {
  const H = typeof TrexHookup !== 'undefined' ? TrexHookup : require('./hookup.js');
  const g = '10 · Расходомер t-mass 300';
  const near = (a, b, e = 0.03) => a != null && Math.abs(a - b) <= e;
  const HOME = ['rootoverview'], SET = [...HOME, 'fset'], DIAG = [...HOME, 'fdiag'], OUT = [...SET, 'fout'], ADV = [...SET, 'fadv'], MEAS = [...DIAG, 'fmeas'], SIM = [...DIAG, 'fsim'], HART = [...HOME, 'fexp', 'fcom', 'fhart'];
  const page = (k) => (c) => c.page === k;
  // На нужном экране ждём, пока показание установится, а не уходим с него
  const wait = (list) => (c) => (c.page === list.at(-1) ? [] : list);
  // Правки: [путь, параметр, значение, вводят числом]. Карандаш → значение → OK, затем «Отпр.» и «Отправить»
  const edits = (list, last = ['snd', 'sgo']) => (c) => {
    const x = list.find(([, k, v]) => String(c.s.pend[k]) !== String(v));
    if (!x) return c.page === 'tedit' ? ['back'] : last;
    const [where, k, v, typed] = x;
    if (c.page === 'tedit') return c.s.edit !== k ? ['back'] : typed ? ['#tv=' + v, 'tok'] : String(c.s.pick) === String(v) ? ['tok'] : ['o:' + v];
    return c.page === 'tsend' ? ['back'] : [...where, 'e:' + k];
  };
  const fresh = (c, f, o = {}) => {
    const s = c.fresh(5, f), { c: cfg, ...rest } = o;
    Object.assign(s, rest);
    Object.assign(s.c, cfg);
    c.FlowModel.settle(s);
    return s;
  };
  const read = (c) => c.FlowModel.read(c.s), alert = (c, k) => read(c).alerts.some((a) => a.key === k);
  const lid = { t: 'Снимите крышку: под ней дисплей, за дисплеем клеммы.', u: 'Зажим крышки — шестигранник 3 мм. Во взрывоопасной зоне крышку под напряжением не снимают.', path: (c) => (c.s.lid ? [] : ['rootmenu', 'disconnect', 'lid']), ok: (c) => c.s.lid && c.hooked };
  const cure = (t) => ({ t, path: (c) => (c.s.failure === 'ok' ? [] : ['rootmenu', 'faults', 'flt:' + c.s.failure]), ok: (c) => c.s.failure === 'ok' });
  const manual = { t: 'Предупредите оператора и переведите контур в ручной режим.', u: 'Trex об этом не напомнит: запись сразу меняет ток в петле.' };
  // Ток выхода: включить моделирование и задать значение, оба изменения уходят одним списком
  const amps = (v, u) => ({ t: 'Задайте ' + String(v).replace('.', ',') + ' мА и отправьте.', u, path: (c) => edits([...(c.s.sim.mA == null ? [[SIM, 'xcur', 'ON']] : []), [SIM, 'xma', v, true]])(c), ok: (c) => c.s.sim.mA === v && near(c.loop.i, v) });
  const LIST = [
    {
      id: 'f-hook', t: 'Подключиться к расходомеру', goal: 'Клеммы 26 и 27, экран «Онлайн режим»',
      init: (c) => H.off(fresh(c)),
      steps: [
        lid,
        { t: 'Прибор четырёхпроводный. Куда ставить щупы?', u: 'Питание 24 В приходит на 1 и 2, выход 4–20 мА с HART — на 26 и 27.', ask: { o: ['26 и 27: токовый выход', '1 и 2: питание'], a: 0, no: 'По проводам питания HART не идёт.' } },
        ...H.steps({ red: 'Клемма 26 — плюс токового выхода 1.', black: 'Клемма 27 — минус. Для связи HART полярность щупов не важна.', on: 'Trex пишет «Напряжение с разъёмов HART» и «Обнаружена связь по HART». Нажмите HART.' }),
        { t: 'Открылся «Онлайн режим». Почему нет шкал и клавиш «Инструменты» и «Настройка»?', u: 'В шапке: прибор «t-mass 300 500», под ним тег.', ask: { o: ['Для этого прибора Trex показывает меню самого прибора', 'Trex подключился не полностью'], a: 0, no: 'Вид экрана задаёт описание прибора (DD). У t-mass это список: Operation, Setup, Diagnostics, Expert.' } },
        { t: 'Сверьте тег в шапке с биркой на трубе: 10-FT-106.', u: 'До любой записи убедитесь, что это тот самый прибор.' },
      ],
      end: 'Trex подключают параллельно петле. Питать такой прибор от Trex нельзя: у него своё питание.',
    },
    {
      id: 'f-tour', t: 'Экран и меню прибора', goal: 'Строки, карандаш, стрелка, «Назад»',
      init: (c) => fresh(c),
      steps: [
        { t: 'Четыре раздела: Operation — управление, Setup — настройка, Diagnostics — диагностика, Expert — все параметры.', u: 'Названия английские: их даёт описание прибора. Удерживайте строку — появится перевод.' },
        { t: 'Откройте Setup (настройка).', u: 'Синяя стрелка в кружке: внутри есть ещё строки.', path: SET, ok: page('fset') },
        { t: 'Откройте System units (единицы измерения).', path: [...SET, 'funit'], ok: page('funit') },
        { t: 'Справа у строк карандаш. Что он значит?', ask: { o: ['Значение можно изменить', 'Значение неверное'], a: 0, no: 'Строки без карандаша только показывают значение.' } },
        { t: 'Mass flow unit — единица массового расхода. Volume flow unit стоит l/h. Это…', ask: { o: ['литры в час', 'фунты в час'], a: 0, no: 'Фунты в час — lb/h.' } },
        { t: 'Над нижними клавишами видна галочка «вниз». Что это?', ask: { o: ['Список длиннее экрана: прокрутите', 'Есть ошибка'], a: 0, no: 'Ниже ещё плотность, температура, давление, скорость, длина и формат даты.' } },
        { t: 'Вернитесь на шаг: «Назад».', path: ['back'], ok: page('fset') },
        { t: 'Откройте «Меню» самого Trex.', u: 'Здесь отключение от прибора, избранное и конфигурации.', path: ['rootmenu'], ok: page('menu') },
        { t: 'Вернитесь: «Онлайн режим».', path: HOME, ok: page('overview') },
      ],
      end: 'Клавиша «Онлайн режим» из любого места возвращает в начало меню прибора.',
    },
    {
      id: 'f-vars', t: 'Измеренные значения', goal: 'Measured values: масса, объём, скорость, ток',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Diagnostics → Measured values (измеренные значения).', path: MEAS, ok: page('fmeas') },
        { t: 'Откройте Process variables (переменные процесса).', path: [...MEAS, 'fpv'], ok: page('fpv') },
        { t: 'Mass flow — массовый расход. Сколько сейчас?', ask: { o: ['2000 kg/h', '4000 kg/h', '1200 kg/h'], a: 0, no: 'Первая строка списка.' } },
        { t: 'Corrected volume flow — это объём…', ask: { o: ['при эталонных условиях: 0 °C, 1,013 бар', 'при рабочем давлении', 'за сутки'], a: 0, no: 'Рабочий объём — Volume flow. Приведённый не зависит от давления и температуры.' } },
        { t: 'Поставьте расход 3000 кг/ч на стенде.', path: ['#slider=3000'], ok: (c) => c.s.q === 3000 },
        { t: 'Посмотрите ток: Measured values → Output values → Current output 1.', path: [...MEAS, 'fval', 'fval1'], ok: page('fval1') },
        { t: 'Output current — расчёт прибора, Measured current — измеренный на выходе. Каким он станет?', u: 'I = 4 + 16 × 3000 / 4000.', ask: { o: ['16 мА', '12 мА', '15 мА'], a: 0, no: '3000 / 4000 = 0,75 шкалы: 4 + 12.' } },
        { t: 'Откройте Totalizer (сумматоры).', path: (c) => (c.page === 'fval1' || c.page === 'fval' ? ['back'] : [...MEAS, 'ftot']), ok: page('ftot') },
      ],
      end: 'Для проверки прибора сравнивают массу по HART, показание на дисплее и ток в петле: все три должны сойтись.',
    },
    {
      id: 'f-info', t: 'Паспорт и журнал', goal: 'Device information, наработка, события',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Diagnostics (диагностика).', path: DIAG, ok: page('fdiag') },
        { t: 'Что показывает Operating time from restart?', ask: { o: ['Сколько прошло после включения', 'Срок до поверки'], a: 0, no: 'По ней видно, пропадало ли питание. Operating time — вся наработка.' } },
        { t: 'Откройте Device information (сведения о приборе).', path: [...DIAG, 'finfo'], ok: page('finfo') },
        { t: 'Какая Firmware version (версия прошивки)?', ask: { o: ['01.00.00', '2.02.00', '0x1160'], a: 0, no: '2.02.00 — версия шильдика ENP, 0x1160 — тип прибора HART.' } },
        { t: 'Откройте Event logbook → Event list (список событий).', path: (c) => (c.page === 'finfo' ? ['back'] : [...DIAG, 'fbook', 'flog']), ok: page('flog') },
        { t: 'I1089 Power on — включение питания. Что значит буква I?', ask: { o: ['Информация', 'Неисправность'], a: 0, no: 'F — неисправность, C — проверка функций, S — вне спецификации, M — нужно обслуживание.' } },
      ],
      end: 'Перед работой запишите версию, наработку и последние события: по ним видно, что меняли и когда пропадало питание.',
    },
    {
      id: 'f-diag', t: 'Прочитать диагностику', goal: 'Код, класс, меры: S979',
      init: (c) => fresh(c, 'wet'),
      steps: [
        { t: 'Откройте Diagnostics. Первая строка — Actual diagnostics (текущее сообщение).', path: DIAG, ok: page('fdiag') },
        { t: 'S979 Unstable process conditions — нестабильные условия процесса. Прибор меряет?', ask: { o: ['Да, это предупреждение', 'Нет, выход в аварии'], a: 0, no: 'Класс S — вне спецификации. По этому коду измерение продолжается.' } },
        { t: 'Показание скачет и выше настоящего. Причина?', u: 'Влага на нагретом элементе уносит лишнее тепло.', ask: { o: ['Капли в газе', 'Обрыв петли', 'Неверная шкала'], a: 0, no: 'Тепловой расходомер рассчитан на сухой газ.' } },
        { t: 'Все сообщения сразу — в Diagnostic list. Откройте.', path: [...DIAG, 'flist'], ok: page('flist') },
        cure('Газ осушили: снимите отказ на стенде.'),
        { t: 'Убедитесь, что сообщение ушло: Diagnostics.', path: wait(['rootmenu', ...DIAG]), ok: (c) => c.page === 'fdiag' && !read(c).alerts.length },
        { t: 'Где теперь S979?', ask: { o: ['В Previous diagnostics и в журнале', 'Нигде'], a: 0, no: 'Previous diagnostics — предыдущее сообщение. В Event list есть и начало, и конец.' } },
      ],
      end: 'Порядок: код, класс (буква), меры по РЭ. Ушедшее сообщение остаётся в журнале со временем.',
    },
    {
      id: 'f-setup', t: 'Ввод в работу', goal: 'Газ, давление, диаметр, шкала',
      init: (c) => fresh(c, null, { c: { dia: 100, press: 1, ohi: 2000 } }),
      steps: [
        { t: 'Труба 150 мм, а в приборе 100. Во сколько раз занижен расход?', ask: { o: ['В 2,25', 'В 1,5'], a: 0, no: 'Площадь — квадрат диаметра: (150/100)².' } }, manual,
        { t: 'Проверьте газ: Setup → Measurement mode (режим измерений).', path: [...SET, 'fmode'], ok: page('fmode') },
        { t: 'Air or compressed air — воздух. По трубе идёт воздух. Менять?', ask: { o: ['Нет, верно', 'Да, на Gas'], a: 0, no: 'Для воздуха свойства уже заложены.' } },
        { t: 'Expert → Sensor → External compensation → Pressure: впишите 6 бар абс. и нажмите OK.', u: 'External compensation — внешняя компенсация. Абсолютное = по манометру + 1. Не отправляйте: соберём все правки.', path: edits([[[...HOME, 'fexp', 'fxsen', 'fxext'], 'press', 6, true]]), ok: (c) => +c.s.pend.press === 6 },
        { t: 'Setup → Sensor adjustment (настройка сенсора) → Pipe inner diameter: 150 мм.', path: edits([[[...SET, 'fins'], 'dia', 150, true]]), ok: (c) => +c.s.pend.dia === 150 },
        { t: 'Setup → Current output 1 → 20 mA value: 4000.', path: edits([[OUT, 'ohi', 4000, true]]), ok: (c) => +c.s.pend.ohi === 4000 },
        { t: 'Нажмите «Отпр.» и сверьте список.', path: ['snd'], ok: page('tsend') },
        { t: 'В списке три строки. Нажмите «Отправить».', path: ['snd', 'sgo'], ok: (c) => c.s.c.ohi === 4000 && c.s.c.dia === 150 && c.s.c.press === 6 },
        { t: 'Расход 2000 кг/ч. Ток?', ask: { o: ['12 мА', '8 мА', '20 мА'], a: 0, no: 'Половина шкалы 0…4000.' } },
      ],
      end: 'После ввода в работу сверяют расход с балансом и снимают копию: Setup → Advanced setup → Configuration backup.',
    },
    {
      id: 'f-units', t: 'Сменить единицы', goal: 'System units: l/h → m³/h',
      init: (c) => fresh(c),
      steps: [
        { t: 'Volume flow (рабочий объём) прибор показывает в l/h. Откройте Setup → System units.', path: [...SET, 'funit'], ok: page('funit') },
        { t: 'Volume flow unit: карандаш → m³/h → OK.', path: edits([[[...SET, 'funit'], 'uqv', 'm³/h']]), ok: (c) => c.s.pend.uqv === 'm³/h' },
        { t: 'Строка жёлтая. Прибор уже перешёл на m³/h?', ask: { o: ['Нет, правка пока только в Trex', 'Да'], a: 0, no: 'Жёлтая строка — не отправлено.' } },
        { t: 'Отправьте: «Отпр.» → «Отправить».', path: ['snd', 'sgo'], ok: (c) => c.s.c.uqv === 'm³/h' },
        { t: 'Проверьте: Diagnostics → Measured values → Process variables.', path: [...MEAS, 'fpv'], ok: page('fpv') },
        { t: 'Изменился ли ток?', ask: { o: ['Нет: на выходе массовый расход', 'Да, в 1000 раз'], a: 0, no: 'Если сменить единицу величины, которая стоит на выходе, прибор стенда пересчитает и шкалу.' } },
      ],
      end: 'Единицу массового расхода меняют вместе со шкалой в РСУ, иначе числа разойдутся.',
    },
    {
      id: 'f-range', t: 'Сменить шкалу и демпфирование', goal: 'Карандаш, OK, «Отпр.», «Отправить»',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Setup → Current output 1. Впишите 20 mA value = 5000 и Damping output 1 = 5. Не отправляйте.', u: '20 mA value — расход для 20 мА, Damping — демпфирование в секундах.', path: edits([[OUT, 'ohi', 5000, true], [OUT, 'odamp', 5, true]], []), ok: (c) => +c.s.pend.ohi === 5000 && +c.s.pend.odamp === 5 },
        { t: 'Нажмите «Отпр.» справа вверху.', path: ['snd'], ok: page('tsend') },
        { t: 'Чем отличаются «Сбросить» и «Отмена»?', ask: { o: ['«Сбросить» стирает правки, «Отмена» оставляет их жёлтыми', 'Ничем'], a: 0, no: '«Отмена» закрывает список, правки можно отправить позже.' } },
        { t: 'Нажмите «Отправить».', path: ['snd', 'sgo'], ok: (c) => c.s.c.ohi === 5000 && c.s.c.odamp === 5 },
        { t: 'Расход тот же, 2000. Ток станет…', u: '2000 / 5000 = 0,4 шкалы.', ask: { o: ['10,4 мА', '12 мА', '8 мА'], a: 0, no: '4 + 16 × 0,4.' } },
        { t: 'Что нужно сделать в РСУ?', ask: { o: ['Поставить ту же шкалу 0…5000', 'Ничего'], a: 0, no: 'Иначе РСУ покажет 1600 вместо 2000 кг/ч.' } },
      ],
      end: 'Жёлтая строка — ещё не запись. В прибор уходит весь список сразу.',
    },
    {
      id: 'f-cut', t: 'Газ идёт, а расход ноль', goal: 'Low flow cut off: отсечка малого расхода',
      init: (c) => fresh(c, 'cut'),
      steps: [
        { t: 'По трубе идёт 1000 кг/ч, прибор показывает 0. Откройте Diagnostics.', path: DIAG, ok: page('fdiag') },
        { t: 'S842 Process limit — рабочее предельное значение. О чём он?', ask: { o: ['Сработала отсечка малого расхода', 'Отказал датчик'], a: 0, no: 'Отказ датчика — класс F. S842 значит: активно отсечение при низком расходе.' } },
        { t: 'Откройте Setup → Low flow cut off.', path: [...SET, 'fcut'], ok: page('fcut') },
        { t: 'On value — порог включения: 1500 kg/h. Поставьте 40 и отправьте.', u: 'Значение порога берут из проекта. Здесь было 40 кг/ч, 1 % шкалы.', path: edits([[[...SET, 'fcut'], 'con', 40, true]]), ok: (c) => c.s.c.con === 40 },
        { t: 'Проверьте Process variables: снова 1000.', path: wait([...MEAS, 'fpv']), ok: (c) => c.page === 'fpv' && near(read(c).qm, 1000, 10) },
        { t: 'Off value 50 %. Когда отсечка снимется?', ask: { o: ['Когда расход поднимется до 60 кг/ч', 'Когда упадёт до 20 кг/ч'], a: 0, no: '40 + 50 % = 60: расход должен подняться над порогом.' } },
      ],
      end: 'Отсечка убирает ложные показания при закрытой задвижке. Завышенный порог прячет настоящий расход.',
    },
    {
      id: 'f-loop', t: 'Проверка токовой петли', goal: 'Simulation: 4, 12, 20 мА',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Откройте Diagnostics → Simulation (моделирование).', path: SIM, ok: page('fsim') },
        { t: 'Current output 1 simulation: выберите On и нажмите OK.', u: 'Появится строка Value current output 1 — какой ток выдать. С завода 3,59 мА, поэтому сразу впишем 4.', path: edits([[SIM, 'xcur', 'ON']]), ok: (c) => c.s.pend.xcur === 'ON' },
        amps(4, 'РСУ должна показать 0 кг/ч.'), amps(12, 'РСУ: 2000 кг/ч.'), amps(20, 'РСУ: 4000 кг/ч.'),
        { t: 'Что горит на приборе во время проверки?', ask: { o: ['C491: моделируется токовый выход', 'F803', 'Ничего'], a: 0, no: 'Класс C — проверка функций.' } },
        { t: 'Завершите: Current output 1 simulation → Off, отправьте.', path: edits([[SIM, 'xcur', 'OFF']]), ok: (c) => c.s.sim.mA == null },
        { t: 'Проверьте ток: Measured values → Output values → Current output 1.', path: wait([...MEAS, 'fval', 'fval1']), ok: (c) => c.page === 'fval1' && near(c.loop.i, 12) },
      ],
      end: 'Забытое моделирование — частая причина «застывшего» показания.',
    },
    {
      id: 'f-alarm', t: 'Проверка аварии в РСУ', goal: 'Failure mode и Device alarm simulation',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Setup → Current output 1 и найдите Failure mode (режим отказа).', path: OUT, ok: page('fout') },
        { t: 'Стоит Max. Какой ток выдаст прибор при аварии?', ask: { o: ['22,5 мА', '3,59 мА', '0 мА'], a: 0, no: 'Max. — 22,5 мА, Min. — 3,59 мА.' } }, manual,
        { t: 'Diagnostics → Simulation → Device alarm simulation: On, отправьте.', path: edits([[SIM, 'xalarm', 'ON']]), ok: (c) => c.s.sim.alarm && near(c.loop.i, 22.5) },
        { t: 'РСУ должна показать…', ask: { o: ['Отказ датчика, а не большой расход', 'Расход 4625 кг/ч'], a: 0, no: 'Ток выше 21 мА по NAMUR NE 43 — это отказ.' } },
        { t: 'Верните Off и отправьте.', path: edits([[SIM, 'xalarm', 'OFF']]), ok: (c) => !c.s.sim.alarm && near(c.loop.i, 12) },
      ],
      end: 'Так проверяют блокировки и сигнализацию без вмешательства в прибор.',
    },
    {
      id: 'f-tot', t: 'Сбросить сумматор', goal: 'Operation → Totalizer handling',
      init: (c) => fresh(c),
      steps: [
        { t: 'Запишите показание: Diagnostics → Measured values → Totalizer.', path: [...MEAS, 'ftot'], ok: page('ftot') },
        { t: 'Откройте Operation → Totalizer handling (управление сумматором).', path: [...HOME, 'foper', 'fhand'], ok: page('fhand') },
        { t: 'Control Totalizer 1: Reset + totalize, отправьте.', u: 'Reset + totalize — сбросить и считать дальше. Reset + hold обнулит и оставит стоять.', path: edits([[[...HOME, 'foper', 'fhand'], 'xtot1', 'RESET_RUN']]), ok: (c) => c.s.tot[0].sum < 3000 && c.s.tot[0].run },
        { t: 'Проверьте Totalizer value 1.', path: [...MEAS, 'ftot'], ok: page('ftot') },
        { t: 'Сумматор 2 тоже обнулился?', ask: { o: ['Нет, сброшен только первый', 'Да'], a: 0, no: 'Все сразу сбрасывает отдельная строка Reset all totalizers.' } },
      ],
      end: 'Прежнее значение после сброса не вернуть: запишите его до команды.',
    },
    {
      id: 'f-copy', t: 'Резервная копия', goal: 'Configuration backup: снять, сравнить, вернуть',
      init: (c) => { const s = fresh(c); s.first = s.saved; },
      steps: [
        { t: 'Setup → Advanced setup → Configuration backup.', u: 'Advanced setup — расширенная настройка. Копия лежит в памяти самого прибора.', path: [...ADV, 'fback'], ok: page('fback') },
        { t: 'Configuration management → Execute backup (сделать копию), отправьте.', path: edits([[[...ADV, 'fback'], 'xconf', 'save']]), ok: (c) => c.s.saved > c.s.first },
        { t: 'Испортите настройку: Sensor adjustment → Pipe inner diameter 200, отправьте.', path: edits([[[...SET, 'fins'], 'dia', 200, true]]), ok: (c) => c.s.c.dia === 200 },
        { t: 'Configuration management → Compare (сравнить), отправьте.', path: edits([[[...ADV, 'fback'], 'xconf', 'compare']]), ok: (c) => c.s.cmp === 'diff' },
        { t: 'Comparison result: Settings not identical. Что это значит?', ask: { o: ['Настройку меняли после копии', 'Копия повреждена'], a: 0, no: 'Settings not identical — настройки не идентичны.' } },
        { t: 'Верните копию: Restore, отправьте.', path: edits([[[...ADV, 'fback'], 'xconf', 'restore']]), ok: (c) => c.s.c.dia === 150 },
      ],
      end: 'Compare отвечает на вопрос «кто-то менял настройку?» за полминуты.',
    },
    {
      id: 'f-hart', t: 'Переменные HART', goal: 'Expert → Communication → HART output',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Expert → Communication → HART output.', path: HART, ok: page('fhart') },
        { t: 'Откройте Information (сведения).', path: [...HART, 'fhinf'], ok: page('fhinf') },
        { t: 'Device type 0x1160, Device revision 1. Зачем они нужны?', ask: { o: ['По ним подбирают описание прибора (DD) для РСУ и Trex', 'Это адрес в сети'], a: 0, no: 'Адрес — HART address в Configuration.' } },
        { t: 'Откройте Output: какие величины уходят в РСУ.', path: (c) => (c.page === 'fhinf' ? ['back'] : [...HART, 'fhout']), ok: page('fhout') },
        { t: 'Поставьте SV (вторую переменную) — Corrected volume flow, отправьте.', path: edits([[[...HART, 'fhout'], 'sv', 'qn']]), ok: (c) => c.s.c.sv === 'qn' },
        { t: 'Изменится ли ток 4–20 мА?', ask: { o: ['Нет: величину на выходе задаёт Current output 1', 'Да'], a: 0, no: 'Assign PV…QV и Assign current output 1 — разные параметры.' } },
      ],
      end: 'После смены переменных HART сообщите наладчику РСУ: там читают их по порядку PV, SV, TV, QV.',
    },
    {
      id: 'f-wp', t: 'Запись не проходит', goal: 'Hardware locked: переключатель WP',
      init: (c) => fresh(c, 'wp'),
      steps: [
        { t: 'Setup → Device tag: впишите 10-FT-107 и отправьте.', path: (c) => (c.s.no ? [] : edits([[SET, 'tag', '10-FT-107', true]])(c)), ok: (c) => !!c.s.no },
        { t: 'Прибор отклонил изменение. Причина?', ask: { o: ['На плате включён WP', 'Нет связи', 'Неверный код'], a: 0, no: 'Прибор ответил, значит связь есть. Код доступа закрывает только дисплей и веб-сервер.' } },
        { t: 'Проверьте Operation → Locking status (статус блокировки).', path: (c) => (c.page === 'tsend' ? ['back'] : [...HOME, 'foper']), ok: page('foper') },
        { t: 'Hardware locked — заблокировано аппаратно. Можно снять с Trex?', ask: { o: ['Нет, только переключателем на плате', 'Да, через Expert'], a: 0, no: 'WP — первый переключатель на плате под дисплеем.' } },
        cure('Переведите WP в OFF: снимите отказ на стенде.'),
        { t: 'Правка осталась жёлтой. Отправьте тег ещё раз.', path: ['rootmenu', 'rootoverview', 'snd', 'sgo'], ok: (c) => c.s.c.tag === '10-FT-107' },
      ],
      end: 'После работ переключатель возвращают в ON, если так требует проект.',
    },
    {
      id: 'f-power', t: 'Напряжение есть, прибор молчит', goal: 'Отдельное питание',
      init: (c) => H.off(fresh(c, 'supply')),
      steps: [
        lid,
        { t: 'Красный щуп — на 26.', path: ['rootmenu', 'disconnect', 'lead:red', 'pin:plus'], ok: (c) => !!(c.s.probes & 1) },
        { t: 'Чёрный щуп — на 27.', path: ['rootmenu', 'disconnect', 'lead:black', 'pin:minus'], ok: (c) => !!(c.s.probes & 2) },
        { t: '«Напряжение с разъёмов HART», но «Нет связи». Почему?', ask: { o: ['Петля запитана, а сам прибор нет', 'Перепутаны щупы', 'Неисправен Trex'], a: 0, no: 'Напряжение на 26 и 27 даёт шкаф. Прибор питается с 1 и 2.' } },
        { t: 'Дисплей тёмный. Что мерить?', ask: { o: ['Напряжение на 1 и 2: 19,2–28,8 В', 'Ток на 26'], a: 0, no: 'Сначала напряжение и полярность питания.' } },
        cure('На 1 и 2 было 14 В. Восстановите питание: снимите отказ.'),
        { t: 'Нажмите HART.', path: (c) => (c.page === 'faults' ? ['back'] : ['online']), ok: (c) => c.s.online },
      ],
      end: 'У четырёхпроводного прибора «напряжение в петле есть» ещё не значит «прибор запитан».',
    },
    {
      id: 'f-low', t: 'Расход занижен, сообщений нет', goal: 'Настройка верна — смотрим датчик',
      init: (c) => fresh(c, 'dirt'),
      steps: [
        { t: 'По балансу 2000 кг/ч, прибор показывает 1640. Откройте Diagnostics.', path: DIAG, ok: page('fdiag') },
        { t: 'Actual diagnostics пусто. Сверьте газ: Setup → Measurement mode.', path: [...SET, 'fmode'], ok: page('fmode') },
        { t: 'Сверьте трубу: Sensor adjustment.', path: (c) => (c.page === 'fmode' ? ['back'] : [...SET, 'fins']), ok: page('fins') },
        { t: 'Воздух, 150 mm, Installation factor 1. Настройка верна. Причина?', ask: { o: ['Отложения на датчике или его поворот', 'Обрыв петли', 'Шкала тока'], a: 0, no: 'Занижен сам Mass flow по HART, шкала тока на него не влияет.' } },
        { t: 'Можно ли подогнать Installation factor (монтажным коэффициентом)?', ask: { o: ['Нет: сначала осмотр и очистка', 'Да, 1,22'], a: 0, no: 'Налёт растёт, поправка скроет неисправность.' } },
        cure('Сбросили давление, сняли датчик, очистили мягкой щёткой. Снимите отказ.'),
        { t: 'Проверьте Process variables: снова 2000.', path: wait(['rootmenu', ...MEAS, 'fpv']), ok: (c) => c.page === 'fpv' && near(read(c).qm, 2000, 10) },
      ],
      end: 'Порядок: сообщения, настройка, потом датчик. Очистка — РЭ I 300, с. 172.',
    },
    {
      id: 'f-sim', t: 'Ток застыл', goal: 'Забытое моделирование: C491',
      init: (c) => fresh(c, 'sim'),
      steps: [
        { t: 'Поставьте расход 3000 кг/ч.', path: ['#slider=3000'], ok: (c) => c.s.q === 3000 },
        { t: 'Mass flow 3000, а ток 8 мА. Откройте Diagnostics.', path: DIAG, ok: (c) => c.page === 'fdiag' && alert(c, 'C491') },
        { t: 'C491 Current output 1 simulation. Кто виноват?', ask: { o: ['Кто-то не выключил моделирование', 'Модуль ввода-вывода'], a: 0, no: 'Класс C — проверка функций, а не отказ.' } },
        { t: 'Simulation → Current output 1 simulation: Off, отправьте.', path: edits([[SIM, 'xcur', 'OFF']]), ok: (c) => c.s.sim.mA == null },
        { t: 'Ток стал 16 мА?', ask: { o: ['Да: 0,75 шкалы', 'Нет'], a: 0, no: '4 + 16 × 3000 / 4000 = 16.' } },
      ],
      end: 'Перезапуск питания тоже снимает моделирование, но останавливает измерение.',
    },
    {
      id: 'f-gas', t: 'Расход завышен вдвое', goal: 'Чужой газ в настройке',
      init: (c) => fresh(c, 'gas'),
      steps: [
        { t: 'Воздуха 2000 кг/ч, прибор показывает 3777. Откройте Setup → Measurement mode.', path: [...SET, 'fmode'], ok: page('fmode') },
        { t: 'Gas: Carbon dioxide CO2 — углекислый газ. Почему ошибка?', ask: { o: ['Газы уносят тепло по-разному', 'CO₂ тяжелее трубы'], a: 0, no: 'Прибор пересчитал ту же мощность по свойствам другого газа.' } },
        { t: 'Measurement application: Air or compressed air, отправьте.', path: edits([[[...SET, 'fmode'], 'app', 'air']]), ok: (c) => c.s.c.app === 'air' },
        { t: 'Проверьте Process variables.', u: 'Показание придёт к 2000 kg/h за несколько секунд.', path: wait([...MEAS, 'fpv']), ok: (c) => c.page === 'fpv' && near(read(c).qm, 2000, 100) },
      ],
      end: 'Сообщения при этом нет: прибор не знает, какой газ на самом деле в трубе.',
    },
  ];
  return LIST.map((x) => ({ g, ...x }));
})();
if (typeof module !== 'undefined') module.exports = TrexTmassLessons;
