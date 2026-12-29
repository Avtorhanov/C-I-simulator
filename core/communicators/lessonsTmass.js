// Уроки AMS Trex по тепловому расходомеру t-mass I 300. Названия, коды и порядок — РЭ BA01993D/53/RU/03.23-00, разбивка меню условная, см. pagesTmass.js.
// Стенд: труба DN150, воздух 6 бар абс., 25 °C, шкала 0…4000 кг/ч. Условия шагов проверяет модель core/flow/model.js.
const TrexTmassLessons = (() => {
  const H = typeof TrexHookup !== 'undefined' ? TrexHookup : require('./hookup.js');
  const g = '10 · Расходомер t-mass 300';
  const near = (a, b, e = 0.03) => a != null && Math.abs(a - b) <= e;
  const CFG = ['rootconfig'], SRV = ['rootservice'], SIM = [...SRV, 'sim'], ADM = [...SRV, 'fadm'];
  // Окна методов по порядку: шаг закрыт, когда метод дошёл до окна n или дальше
  const ORDER = { setup: 'warn gas press dia lo hi ok back', loop: 'warn set other fixed back', proc: 'warn n val run back', alarm: 'warn yes run back', restart: 'warn yes run ok back', save: 'n res done back', tot: 'n act ok' };
  const at = (k, n) => (c) => c.s.m?.k === k && ORDER[k].split(' ').indexOf(c.s.m.at) >= ORDER[k].split(' ').indexOf(n);
  // Путь внутри метода: ответы по окнам. Метод закрыли раньше времени — подсказка снова ведёт к его запуску
  const run = (k, nav, map = {}) => (c) => (c.s.m?.k !== k ? [...nav, 'm:' + k] : map[c.s.m.at] || ['mn']);
  const page = (k) => (c) => c.page === k;
  const edits = (list) => (c) => {
    const x = list.find(([, k, v]) => String(c.s.pend[k]) !== String(v));
    if (!x) return ['snd', 'sgo'];
    const [where, k, v, typed] = x;
    return [...where, 'e:' + k, ...(typed ? ['#tv=' + v, 'tok'] : ['o:' + v])];
  };
  const fresh = (c, f, o = {}) => {
    const s = c.fresh(5, f), { c: cfg, ...rest } = o;
    Object.assign(s, rest);
    Object.assign(s.c, cfg);
    c.FlowModel.settle(s);
    return s;
  };
  const M = (c) => c.FlowModel, read = (c) => M(c).read(c.s), alert = (c, k) => read(c).alerts.some((a) => a.key === k);
  const lid = { t: 'Снимите крышку: под ней дисплей, за дисплеем клеммы.', u: 'Зажим крышки — шестигранник 3 мм. Во взрывоопасной зоне крышку под напряжением не снимают.', path: (c) => (c.s.lid ? [] : ['rootmenu', 'disconnect', 'lid']), ok: (c) => c.s.lid && c.hooked };
  const cure = (t) => ({ t, path: (c) => (c.s.failure === 'ok' ? [] : ['rootmenu', 'faults', 'flt:' + c.s.failure]), ok: (c) => c.s.failure === 'ok' });
  const manual = { t: 'Предупредите оператора и переведите контур в ручной режим.', u: 'Trex напомнит об этом сам, но в ручной режим контур переводит только оператор.' };
  const loop = (v, u) => ({ t: 'Задайте ' + v + ' мА.', u, path: run('loop', SIM, { set: ['mo:' + v] }), ok: (c) => c.s.sim.mA === +v && near(c.loop.i, +v) });
  const LIST = [
    {
      id: 'f-hook', t: 'Подключиться к расходомеру', goal: 'Клеммы 26 и 27, поиск прибора',
      init: (c) => H.off(fresh(c)),
      steps: [
        lid,
        { t: 'Прибор четырёхпроводный. Куда ставить щупы?', u: 'Питание 24 В приходит на 1 и 2, выход 4–20 мА с HART — на 26 и 27 (с. 37).', ask: { o: ['26 и 27: токовый выход', '1 и 2: питание'], a: 0, no: 'По проводам питания HART не идёт.' } },
        ...H.steps({ red: 'Клемма 26 — плюс токового выхода 1.', black: 'Клемма 27 — минус. Для связи HART полярность щупов не важна.' }),
        { t: 'Открылся Overview. Сколько кг/ч показывает прибор?', ask: { o: ['2000', '4000', '1200'], a: 0, no: 'Левая шкала: Mass flow, 2000 kg/h. Ток 12 мА — половина шкалы 0…4000.' } },
      ],
      end: 'Trex подключают параллельно петле. Питать такой прибор от Trex нельзя: у него своё питание.',
    },
    {
      id: 'f-vars', t: 'Основные параметры', goal: 'Масса, приведённый объём, скорость, температура',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Service Tools → Variables.', path: [...SRV, 'vars'], ok: page('vars') },
        { t: 'PV, SV, TV, QV — что это?', ask: { o: ['Четыре величины, которые прибор отдаёт по HART', 'Четыре датчика'], a: 0, no: 'PV — масса, SV — сумматор, TV — объём, QV — приведённый объём.' } },
        { t: 'Поставьте расход 3000 кг/ч.', path: ['#slider=3000'], ok: (c) => c.s.q === 3000 },
        { t: 'Массовый расход и скорость выросли. Какой теперь ток?', u: 'I = 4 + 16 × (3000 − 0) / 4000.', ask: { o: ['16,00 мА', '12,00 мА', '15,00 мА'], a: 0, no: '3000 / 4000 = 0,75 шкалы: 4 + 12.' } },
        { t: 'Corrected volume flow — это объём…', ask: { o: ['при эталонных условиях: 0 °C, 1,013 бар', 'при рабочем давлении', 'за сутки'], a: 0, no: 'Рабочий объём — Volume flow. Приведённый не зависит от давления и температуры.' } },
        { t: 'Откройте Trends.', path: [...SRV, 'trend'], ok: page('trend') },
        { t: 'Переключите график на Flow velocity.', path: ['tr:v'], ok: (c) => c.s.tr === 'v' },
      ],
      end: 'Для проверки прибора сравнивают массу по HART, показание на дисплее и ток в петле: все три должны сойтись.',
    },
    {
      id: 'f-info', t: 'Паспорт и наработка', goal: 'Версия, HART, время работы, журнал',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Device Information.', path: ['rootoverview', 'more', 'id'], ok: page('id') },
        { t: 'Какая версия HART у прибора?', ask: { o: ['7', '5', '3'], a: 0, no: 'Строка HART revision.' } },
        { t: 'Откройте Administration.', path: ADM, ok: page('fadm') },
        { t: 'Что показывает Operating time from restart?', ask: { o: ['Сколько прошло после включения', 'Срок до поверки'], a: 0, no: 'По ней видно, пропадало ли питание.' } },
        { t: 'Откройте Event logbook.', path: [...SRV, 'flog'], ok: page('flog') },
      ],
      end: 'Перед диагностикой запишите версию, наработку и последние события: по ним видно, что меняли и когда пропадало питание.',
    },
    {
      id: 'f-diag', t: 'Прочитать диагностику', goal: 'Код, класс, меры: S979',
      init: (c) => fresh(c, 'wet'),
      steps: [
        { t: 'На Overview — Maintenance. Откройте Active diagnostics.', path: ['rootoverview', 'alerts'], ok: page('alerts') },
        { t: 'S979 Unstable process conditions. Прибор меряет?', ask: { o: ['Да, это предупреждение', 'Нет, выход в аварии'], a: 0, no: 'Класс S — вне спецификации. В аварию ток уводят сообщения класса F.' } },
        { t: 'Показание скачет и выше настоящего. Причина?', u: 'Влага на нагретом элементе уносит лишнее тепло.', ask: { o: ['Капли в газе', 'Обрыв петли', 'Неверная шкала'], a: 0, no: 'Тепловой расходомер рассчитан на сухой газ.' } },
        cure('Газ осушили: снимите отказ на стенде.'),
        { t: 'Убедитесь, что сообщение ушло.', path: ['rootmenu', 'rootoverview', 'alerts'], ok: (c) => c.page === 'alerts' && !read(c).alerts.length },
        { t: 'Найдите событие в Event logbook.', path: ['flog'], ok: page('flog') },
      ],
      end: 'Сообщение ушло, но в журнале осталось: с началом, концом и временем.',
    },
    {
      id: 'f-setup', t: 'Ввод в работу', goal: 'Газ, давление, диаметр, шкала',
      init: (c) => fresh(c, null, { c: { dia: 100, press: 1, ohi: 2000 } }),
      steps: [
        { t: 'Труба 150 мм, а в приборе 100. Во сколько раз занижен расход?', ask: { o: ['В 2,25', 'В 1,5'], a: 0, no: 'Площадь — квадрат диаметра: (150/100)².' } }, manual,
        { t: 'Запустите Configure → Commissioning.', path: run('setup', CFG, {}), ok: at('setup', 'gas') },
        { t: 'Выберите газ: Air.', path: run('setup', CFG, { gas: ['mo:air'] }), ok: at('setup', 'press') },
        { t: 'Введите давление 6 бар абс.', u: 'Абсолютное = по манометру + 1.', path: run('setup', CFG, { gas: ['mo:air'], press: ['#mv=6', 'mn'] }), ok: at('setup', 'dia') },
        { t: 'Введите внутренний диаметр 150 мм.', path: run('setup', CFG, { gas: ['mo:air'], press: ['#mv=6', 'mn'], dia: ['#mv=150', 'mn'] }), ok: at('setup', 'lo') },
        { t: 'Задайте шкалу 0…4000 кг/ч.', path: run('setup', CFG, { gas: ['mo:air'], press: ['#mv=6', 'mn'], dia: ['#mv=150', 'mn'], lo: ['#mv=0', 'mn'], hi: ['#mv=4000', 'mn'] }), ok: (c) => c.s.c.ohi === 4000 && c.s.c.dia === 150 },
        { t: 'Закройте метод и вернитесь на Overview.', path: (c) => (c.s.m ? ['mn'] : ['rootoverview']), ok: (c) => c.page === 'overview' },
        { t: 'Расход 2000 кг/ч. Ток?', ask: { o: ['12,00 мА', '8,00 мА', '20,00 мА'], a: 0, no: 'Половина шкалы 0…4000.' } },
      ],
      end: 'После ввода в работу сверяют расход с балансом и сохраняют копию: Administration → Configuration management.',
    },
    {
      id: 'f-range', t: 'Сменить шкалу и демпфирование', goal: 'Карандаш, OK, Send',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Впишите 20 мА = 5000 и демпфирование 5 с. Не отправляйте.', path: (c) => edits([[[...CFG, 'fout'], 'ohi', 5000, true], [[...CFG, 'fout'], 'odamp', 5, true]])(c), ok: (c) => +c.s.pend.ohi === 5000 && +c.s.pend.odamp === 5 },
        { t: 'Нажмите Send и проверьте список изменений.', path: ['snd'], ok: page('tsend') },
        { t: 'Отправьте.', path: ['snd', 'sgo'], ok: (c) => c.s.c.ohi === 5000 && c.s.c.odamp === 5 },
        { t: 'Расход тот же, 2000. Ток станет…', u: '2000 / 5000 = 0,4 шкалы.', ask: { o: ['10,40 мА', '12,00 мА', '8,00 мА'], a: 0, no: '4 + 16 × 0,4.' } },
        { t: 'Что нужно сделать в РСУ?', ask: { o: ['Поставить ту же шкалу 0…5000', 'Ничего'], a: 0, no: 'Иначе РСУ покажет 1600 вместо 2000 кг/ч.' } },
      ],
      end: 'Жёлтая строка — ещё не запись. В прибор уходит весь список сразу по кнопке Send.',
    },
    {
      id: 'f-loop', t: 'Проверка токовой петли', goal: 'Simulation: 4, 12, 20 мА',
      init: (c) => fresh(c),
      steps: [
        manual,
        { t: 'Запустите Simulation → Current output 1 simulation.', path: run('loop', SIM), ok: at('loop', 'set') },
        loop('4', 'РСУ должна показать 0 кг/ч.'), loop('12', 'РСУ: 2000 кг/ч.'), loop('20', 'РСУ: 4000 кг/ч.'),
        { t: 'Что горит на приборе во время проверки?', ask: { o: ['C491: моделируется токовый выход', 'F803', 'Ничего'], a: 0, no: 'Класс C — проверка функций.' } },
        { t: 'Завершите: End simulation.', path: run('loop', SIM, { set: ['mo:end'] }), ok: (c) => c.s.sim.mA == null && (!c.s.m || c.s.m.at === 'back') },
        { t: 'Закройте метод и проверьте, что ток снова идёт за расходом.', path: (c) => (c.s.m ? ['mn'] : ['rootoverview']), ok: (c) => c.page === 'overview' && near(c.loop.i, 12) },
      ],
      end: 'Забытое моделирование — частая причина «застывшего» показания.',
    },
    {
      id: 'f-alarm', t: 'Проверка аварии в РСУ', goal: 'Device alarm simulation и режим отказа',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Current output 1 и найдите Failure mode.', path: [...CFG, 'fout'], ok: page('fout') },
        { t: 'Стоит Max. Какой ток выдаст прибор при аварии?', ask: { o: ['22,5 мА', '3,59 мА', '0 мА'], a: 0, no: 'Max. — 22,5 мА, Min. — 3,59 мА.' } }, manual,
        { t: 'Смоделируйте аварию.', path: run('alarm', SIM, { yes: ['mo:1'] }), ok: (c) => c.s.sim.alarm && near(c.loop.i, 22.5) },
        { t: 'РСУ должна показать…', ask: { o: ['Отказ датчика, а не большой расход', 'Расход 4625 кг/ч'], a: 0, no: 'Ток выше 21 мА по NAMUR NE 43 — это отказ.' } },
        { t: 'Завершите моделирование.', path: run('alarm', SIM), ok: (c) => !c.s.sim.alarm && near(c.loop.i, 12) },
        { t: 'Вернитесь на Overview.', path: (c) => (c.s.m ? ['mn'] : ['rootoverview']), ok: page('overview') },
      ],
      end: 'Так проверяют блокировки и сигнализацию без вмешательства в прибор.',
    },
    {
      id: 'f-tot', t: 'Сбросить сумматор', goal: 'Totalizer handling',
      init: (c) => fresh(c),
      steps: [
        { t: 'Откройте Totalizer handling и запишите Totalizer 1.', path: [...SRV, 'fhand'], ok: page('fhand') },
        { t: 'Запустите Control totalizer и выберите Totalizer 1.', path: run('tot', [...SRV, 'fhand'], { n: ['mo:1'] }), ok: at('tot', 'act') },
        { t: 'Выберите Reset + totalize.', u: 'Reset + hold обнулит и оставит сумматор стоять.', path: run('tot', [...SRV, 'fhand'], { n: ['mo:1'], act: ['mo:RESET_RUN'] }), ok: (c) => c.s.tot[0].sum < 3000 && at('tot', 'ok')(c) },
        { t: 'Закройте метод.', path: (c) => (c.s.m ? ['mn'] : ['fhand']), ok: page('fhand') },
        { t: 'Сумматор 2 тоже обнулился?', ask: { o: ['Нет, сброшен только первый', 'Да'], a: 0, no: 'Все сразу сбрасывает отдельная команда Reset all totalizers.' } },
      ],
      end: 'При аварии прибора сумматор стоит: в настройке задано Stop.',
    },
    {
      id: 'f-copy', t: 'Резервная копия', goal: 'Снять, сравнить, вернуть',
      init: (c) => fresh(c),
      steps: [
        { t: 'Administration → Configuration management → Execute backup.', path: run('save', ADM, { n: ['mo:save'] }), ok: (c) => at('save', 'res')(c) && c.s.m.d.a === 'save' },
        { t: 'Закройте метод и испортите настройку: диаметр 200.', path: (c) => (c.s.m ? ['mn'] : edits([[[...CFG, 'fins'], 'dia', 200, true]])(c)), ok: (c) => c.s.c.dia === 200 },
        { t: 'Сравните настройку с копией.', path: run('save', ADM, { n: ['mo:compare'] }), ok: (c) => at('save', 'res')(c) && c.s.m.d.a === 'compare' },
        { t: 'Settings not identical: Pipe inner diameter. Что делать?', ask: { o: ['Вернуть копию', 'Заменить датчик'], a: 0, no: 'Копия верная, изменён один параметр.' } },
        { t: 'Верните копию: Restore.', path: (c) => (c.s.m?.at === 'res' ? ['mn'] : run('save', ADM, { n: ['mo:restore'] })(c)), ok: (c) => c.s.c.dia === 150 },
      ],
      end: 'Compare отвечает на вопрос «кто-то менял настройку?» за полминуты.',
    },
    {
      id: 'f-wp', t: 'Запись не проходит', goal: 'Переключатель WP',
      init: (c) => fresh(c, 'wp'),
      steps: [
        { t: 'Смените тег на 10-FT-107 и отправьте.', path: (c) => (c.s.no ? [] : edits([[['rootoverview', 'more', 'id'], 'tag', '10-FT-107', true]])(c)), ok: (c) => !!c.s.no },
        { t: 'Device rejected the change. Причина?', ask: { o: ['На плате включён WP', 'Нет связи', 'Неверный код'], a: 0, no: 'Прибор ответил, значит связь есть. Замок виден и на дисплее.' } },
        { t: 'Проверьте Locking status в Administration.', path: (c) => (c.page === 'tsend' ? ['back'] : ADM), ok: page('fadm') },
        cure('Переведите WP в OFF: снимите отказ на стенде.'),
        { t: 'Отправьте тег ещё раз.', path: ['rootmenu', 'rootoverview', 'snd', 'sgo'], ok: (c) => c.s.c.tag === '10-FT-107' },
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
        { t: 'Voltage Detected, но No Communications. Почему?', ask: { o: ['Петля запитана, а сам прибор нет', 'Перепутаны щупы', 'Неисправен Trex'], a: 0, no: 'Напряжение на 26 и 27 даёт шкаф. Прибор питается с 1 и 2.' } },
        { t: 'Дисплей тёмный. Что мерить?', ask: { o: ['Напряжение на 1 и 2: 19,2–28,8 В', 'Ток на 26'], a: 0, no: 'РЭ, с. 146: сначала напряжение и полярность питания.' } },
        cure('На 1 и 2 было 14 В. Восстановите питание: снимите отказ.'),
        { t: 'Нажмите HART.', path: (c) => (c.page === 'faults' ? ['back'] : ['online']), ok: (c) => c.s.online },
      ],
      end: 'У четырёхпроводного прибора «напряжение в петле есть» ещё не значит «прибор запитан».',
    },
    {
      id: 'f-low', t: 'Расход занижен, сообщений нет', goal: 'Настройка верна — смотрим датчик',
      init: (c) => fresh(c, 'dirt'),
      steps: [
        { t: 'По балансу 2000 кг/ч, прибор показывает 1640. Проверьте Active diagnostics.', path: ['rootoverview', 'alerts'], ok: page('alerts') },
        { t: 'Сообщений нет. Сверьте газ и давление: Configure → Medium.', path: [...CFG, 'fmed'], ok: page('fmed') },
        { t: 'Сверьте диаметр: Sensor and pipe.', path: [...CFG, 'fins'], ok: page('fins') },
        { t: 'Воздух, 150 мм, коэффициент 1. Настройка верна. Причина?', ask: { o: ['Отложения на датчике или его поворот', 'Обрыв петли', 'Шкала тока'], a: 0, no: 'Занижен сам Mass flow по HART, шкала тока на него не влияет.' } },
        { t: 'Можно ли подогнать монтажным коэффициентом?', ask: { o: ['Нет: сначала осмотр и очистка', 'Да, 1,22'], a: 0, no: 'Налёт растёт, поправка скроет неисправность.' } },
        cure('Сбросили давление, сняли датчик, очистили мягкой щёткой. Снимите отказ.'),
        { t: 'Проверьте Variables: снова 2000.', path: [...SRV, 'vars'], ok: (c) => c.page === 'vars' && near(read(c).qm, 2000, 10) },
      ],
      end: 'Порядок: сообщения, настройка, потом датчик. Очистка — РЭ, с. 172.',
    },
    {
      id: 'f-sim', t: 'Ток застыл', goal: 'Забытое моделирование: C491',
      init: (c) => fresh(c, 'sim'),
      steps: [
        { t: 'Поставьте расход 3000 кг/ч.', path: ['#slider=3000'], ok: (c) => c.s.q === 3000 },
        { t: 'Mass flow 3000, а ток 8 мА. Откройте Active diagnostics.', path: ['rootoverview', 'alerts'], ok: (c) => c.page === 'alerts' && alert(c, 'C491') },
        { t: 'C491 Current output 1 simulation. Кто виноват?', ask: { o: ['Кто-то не выключил моделирование', 'Модуль ввода-вывода'], a: 0, no: 'Класс C — проверка функций, а не отказ.' } },
        { t: 'Нажмите End simulation.', path: ['alerts', 'fend'], ok: (c) => c.s.sim.mA == null },
        { t: 'Ток стал 16 мА?', ask: { o: ['Да: 0,75 шкалы', 'Нет'], a: 0, no: '4 + 16 × 3000 / 4000 = 16.' } },
      ],
      end: 'Перезапуск питания тоже снимает моделирование, но останавливает измерение.',
    },
    {
      id: 'f-gas', t: 'Расход завышен вдвое', goal: 'Чужой газ в настройке',
      init: (c) => fresh(c, 'gas'),
      steps: [
        { t: 'Воздуха 2000 кг/ч, прибор показывает 3777. Откройте Medium.', path: [...CFG, 'fmed'], ok: page('fmed') },
        { t: 'В настройке углекислый газ. Почему ошибка?', ask: { o: ['Газы уносят тепло по-разному', 'CO₂ тяжелее трубы'], a: 0, no: 'Прибор пересчитал ту же мощность по свойствам другого газа.' } },
        { t: 'Поставьте Air or compressed air и отправьте.', path: edits([[[...CFG, 'fmed'], 'app', 'air']]), ok: (c) => c.s.c.app === 'air' },
        { t: 'Проверьте Variables.', path: [...SRV, 'vars'], ok: (c) => c.page === 'vars' && near(read(c).qm, 2000, 10) },
      ],
      end: 'Сообщения при этом нет: прибор не знает, какой газ на самом деле в трубе.',
    },
  ];
  return LIST.map((x) => ({ g, ...x }));
})();
if (typeof module !== 'undefined') module.exports = TrexTmassLessons;
