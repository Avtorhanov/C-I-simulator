/*
Уроки по операциям, которых не было в основных: 3051 — передаточная функция, уровни аварии, Scaled Variable, диапазон по давлению, заводская калибровка;
5300 — зонд и монтаж, объём, ближняя зона, Probe End Projection, сброс и восстановление. Источники — в pages-extra.js.
*/
const TrexMore = (() => {
  const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
  const at = (k) => (c) => c.page === k;
  const g3 = '3 · Настройка 3051',
    g4 = '4 · Калибровка 3051',
    g6 = '6 · Уровнемер 5300';
  const LOOP = ['rootservice', 'sim', 'loop'],
    AO = ['rootconfig', 'manual', 'analog'],
    BASIC = ['rootconfig', 'rbasic'];
  const manual = { t: 'Предупредите оператора и переведите контур в ручной режим.', u: 'Запись этих параметров сдвигает ток.' };
  return [
    {
      id: 'sqrt', g: g3, t: 'Расход по перепаду: корень', goal: 'AO Transfer Function: Linear → Square Root',
      init(c) {
        c.fresh(0).p = 2.5e5;
        c.clone.show();
      },
      steps: [
        manual,
        { t: 'Подано 25 % перепада. Сколько это расхода?', u: 'Расход пропорционален корню из перепада.', ask: { o: ['25 %', '50 %', '75 %'], a: 1, no: '√0,25 = 0,5.' } },
        { t: 'Manual Setup → Process Variables → Pressure Setup → AO Transfer Function. Выберите Square Root и отправьте.', path: ['rootconfig', 'manual', 'pv', 'pressure', 'xfer', '#xf:sqrt', 'x:xf'], ok: (c) => c.s.xf === 'sqrt' },
        { t: 'Дождитесь 12 мА на стенде.', u: '4 + 16 × √0,25.', path: [], ok: (c) => near(c.loop.i, 12, 0.03) },
        { t: 'Уменьшите перепад до 0,1 % шкалы: ползунок на 0.', u: 'Ниже 4 % выхода корень слишком крутой, прибор держит ровно 4 мА.', path: ['#slider=0'], ok: (c) => c.s.p === 0 && near(c.loop.i, 4, 0.02) },
        { t: 'РСУ тоже умеет извлекать корень. Где его включать?', ask: { o: ['В обоих местах', 'Только в одном: в датчике или в РСУ', 'Нигде'], a: 1, no: 'Двойной корень завысит расход: из 25 % получится 71 %.' } },
      ],
      end: 'Запишите в паспорт контура, где извлекается корень.',
    },
    {
      id: 'namur', g: g3, t: 'Уровни аварии и насыщения', goal: 'NAMUR: 3,6 и 22,5 мА, проверка сигнализации РСУ',
      init: (c) => c.fresh(0),
      steps: [
        manual,
        { t: 'Analog Output → Alarm/Saturation Levels. Прочитайте уровни.', u: 'Стандарт изготовителя: авария 3,75 и 21,75 мА, насыщение 3,9 и 20,8 мА.', path: [...AO, 'sats'], ok: at('sats') },
        { t: 'Выберите NAMUR и нажмите Send.', u: 'Уровни должны совпадать с настройкой РСУ на всём объекте.', path: [...AO, 'sats', '#sat:namur', 'x:sat'], ok: (c) => c.s.sat === 'namur' },
        { t: 'Подайте 15 bar: шкала до 10. Чему равен ток?', path: ['#slider=15'], ok: (c) => near(c.loop.i, 20.5, 0.03) },
        { t: 'Что должна показать РСУ при 20,5 мА?', ask: { o: ['Параметр выше шкалы', 'Отказ датчика'], a: 0, no: '20,5 мА — насыщение: датчик исправен. Отказ — от 21 мА и выше.' } },
        { t: 'Loop Test: задайте 22,5 мА.', u: 'Так проверяют, что РСУ различает насыщение и отказ.', path: [...LOOP, '#ma=22.5', 'other'], ok: (c) => c.s.fix === 22.5 },
        { t: 'Завершите Loop Test.', path: [...LOOP, 'end'], ok: (c) => c.s.fix === null },
        { t: 'Верните 5 bar.', path: ['#slider=5'], ok: (c) => near(c.loop.i, 12, 0.05) },
      ],
      end: 'Сторону аварии, HIGH или LOW, задаёт переключатель на плате датчика, а не Trex.',
    },
    {
      id: 'scaled', g: g3, t: 'Scaled Variable: давление в тонны', goal: 'Две точки: 0 bar = 0 t, 10 bar = 80 t',
      init: (c) => c.fresh(0),
      steps: [
        { t: 'Manual Setup → Process Variables → Scaled Variable.', path: ['rootconfig', 'manual', 'pv', 'svar'], ok: at('svar') },
        { t: 'Единицы t, точка 2: 10 bar = 80. Нажмите Send.', u: 'Точки берут из градуировки ёмкости.', path: ['rootconfig', 'manual', 'pv', 'svar', '#svu=t', '#svp1=0', '#svs1=0', '#svp2=10', '#svs2=80', 'x:sv'], ok: (c) => c.s.sv.s2 === 80 && c.s.sv.u === 't' },
        { t: 'Сколько тонн при 5 bar?', path: ['rootservice', 'vars'], ask: { o: ['40', '50', '80'], a: 0, no: 'Половина давления — половина массы, функция линейная.' } },
        { t: 'Подайте 7,5 bar и посмотрите Variables.', path: ['#slider=7.5'], ok: (c) => near(c.HartModel.scaled(c.s), 60, 0.3) },
      ],
      end: 'Токовый выход при этом не изменился: он по-прежнему следует за давлением.',
    },
    {
      id: 'byp', g: g3, t: 'Диапазон по поданному давлению', goal: 'Range by Applying Pressure: 2 bar = 4 мА, 8 bar = 20 мА',
      init: (c) => c.fresh(0),
      steps: [
        manual,
        { t: 'Подайте 2 bar и дождитесь установления.', path: ['#slider=2'], ok: (c) => near(c.s.pv / 1e5, 2, 0.01) },
        { t: 'Analog Output → Range by Applying Pressure → Set 4 mA.', path: [...AO, 'rba', 'x:ra4'], ok: (c) => near(c.s.l / 1e5, 2) },
        { t: 'Верхний предел стал 12 bar. Почему?', ask: { o: ['Точка 4 мА сдвигает всю шкалу, интервал прежний', 'Ошибка записи'], a: 0, no: 'Было 0–10 bar, стало 2–12: интервал 10 bar сохранился.' } },
        { t: 'Подайте 8 bar.', path: ['#slider=8'], ok: (c) => near(c.s.pv / 1e5, 8, 0.01) },
        { t: 'Set 20 mA.', u: 'Точка 20 мА меняет только верхний предел.', path: [...AO, 'rba', 'x:ra20'], ok: (c) => near(c.s.h / 1e5, 8) },
        { t: 'Верните 5 bar: середина шкалы, 12 мА.', path: ['#slider=5'], ok: (c) => near(c.loop.i, 12, 0.1) },
      ],
      end: 'Это не калибровка: сенсор остался прежним, изменилась только шкала. Точность не лучше эталона, которым подавали давление.',
    },
    {
      id: 'recall', g: g4, t: 'Вернуть заводскую калибровку', goal: 'Restore Factory Calibration после ошибочной подстройки',
      init(c) {
        c.fresh(0).bias = -9e4;
      },
      steps: [
        { t: 'Подано 5 bar, датчик показывает 4,1. Ноль подстроили, когда в трубе было давление. Откройте Restore Factory Calibration.', path: ['rootservice', 'maint', 'rfc'], ok: at('rfc') },
        manual,
        { t: 'Нажмите Restore Sensor Trim.', u: 'Обе подстройки сенсора отменятся.', path: ['rootservice', 'maint', 'rfc', 'x:rfs'], ok: (c) => c.s.bias === 0 },
        { t: 'Убедитесь, что показание вернулось к 5 bar.', path: ['rootservice', 'vars'], ok: (c) => near(c.s.pv / 1e5, 5) },
        { t: 'Что делать дальше?', ask: { o: ['Проверить ноль на сброшенном давлении', 'Ничего, прибор готов'], a: 0, no: 'Заводская калибровка не учитывает сдвиг от монтажа. Ноль проверяют заново.' } },
      ],
      end: 'Zero Trim делают только при нулевом давлении. Проверяют это по манометру, а не по самому датчику.',
    },
    {
      id: 'l11', g: g6, t: '5300: тип зонда и монтаж', goal: 'Probe Type, Mounting Type, размеры патрубка',
      init(c) {
        c.fresh(2).ptype = 'fs';
      },
      steps: [
        { t: 'Basic Setup → Probe → Probe Type. Какой тип записан?', path: [...BASIC, 'rprobe', 'rptype'], ok: at('rptype') },
        { t: 'На бирке жёсткий одинарный зонд. Выберите Rigid Single Lead и отправьте.', u: 'Запасная головка приходит без настроек зонда. Тип и длину берут с бирки.', path: ['#pt:rs', 'x:pt'], ok: (c) => c.s.ptype === 'rs' },
        { t: 'Geometry → Mounting Type: Nozzle, 150 и 200 мм.', u: 'Прибор учитывает патрубок при обработке верхней зоны.', path: [...BASIC, 'rgeo', 'rmnt', '#mnt:nozzle', '#mid=150', '#mh=200', 'x:mnt'], ok: (c) => c.s.mnt === 'nozzle' && c.s.mh === 200 },
        { t: 'UNZ: 0,2 м, не меньше высоты патрубка.', path: [...BASIC, 'rprobe', '#rhold=0.2', 'rsaveProbe'], ok: (c) => c.s.hold === 0.2 },
        { t: 'Verify Level: сравните с замером.', path: [...BASIC, 'rver'], ok: (c) => c.page === 'rver' && near(c.s.pv, c.s.level, 0.01) },
      ],
      end: 'Probe Length меняют, только если зонд укоротили или поставили запасную головку.',
    },
    {
      id: 'l12', g: g6, t: '5300: объём ёмкости', goal: 'Volume: вертикальный цилиндр Ø2 м, высота 3 м',
      init: (c) => c.fresh(2),
      steps: [
        { t: 'Basic Setup → Volume.', path: [...BASIC, 'rvol'], ok: at('rvol') },
        { t: 'Vertical Cylinder, диаметр 2 м, высота 3 м. Send.', path: [...BASIC, 'rvol', '#vt:vcyl', '#vw=2', '#vl=3', '#va=0', 'x:vol'], ok: (c) => c.s.vol.type === 'vcyl' && c.s.vol.w === 2 },
        { t: 'Уровень 1,4 м. Какой объём?', u: 'π · 1² · 1,4.', path: ['rootservice', 'vars'], ask: { o: ['4,40 м³', '2,80 м³', '8,80 м³'], a: 0, no: 'Площадь сечения 3,14 м², умножьте на уровень.' } },
        { t: 'Под нижней отметкой ещё 0,3 м³. Впишите Volume Offset 0,3.', path: [...BASIC, 'rvol', '#va=0.3', 'x:vol'], ok: (c) => c.s.vol.add === 0.3 },
      ],
      end: 'Для ёмкости сложной формы в приборе есть градуировочная таблица Strap Table. На стенде её нет.',
    },
    {
      id: 'l13', g: g6, t: '5300: помеха в ближней зоне', goal: 'Trim Near Zone: гасим эхо патрубка',
      init(c) {
        const a = c.fresh(2, 'false');
        a.level = 2.3;
        c.clone.show();
      },
      steps: [
        { t: 'Уровень 2,30 м, а прибор держится за пик у патрубка. Откройте Echo Curve.', path: ['rootconfig', 'rcurve'], ok: at('rcurve') },
        { t: 'Echo Tuning → Near Zone → Trim Near Zone.', path: ['rootconfig', 'recho', 'rnear', 'x:tnz'], ok: (c) => c.page === 'rnear' },
        { t: 'Прибор откажет: продукт ближе 1 м к фланцу. Опустите уровень до 1,4 м.', path: ['#slider=1.4'], ok: (c) => near(c.s.level, 1.4) },
        { t: 'Повторите Trim Near Zone.', path: ['rootconfig', 'recho', 'rnear', 'x:tnz'], ok: (c) => c.s.tnz },
        { t: 'Показание вернулось к 1,40 м. Проверьте эхограмму.', path: ['rootconfig', 'rcurve'], ok: (c) => c.page === 'rcurve' && near(c.s.pv, 1.4, 0.01) },
      ],
      end: 'Если помеха выше порога и после подстройки, увеличьте UNZ или обучите порог: Measure and Learn.',
    },
    {
      id: 'l14', g: g6, t: '5300: слабое эхо, уровень по концу зонда', goal: 'Probe End Projection для продукта с малой ДП',
      init: (c) => c.fresh(2, 'weak'),
      steps: [
        { t: 'Поверхность не найдена: у нефтепродукта слабое отражение. Откройте Echo Curve.', u: 'Пик поверхности ниже порога, но конец зонда виден.', path: ['rootconfig', 'rcurve'], ok: at('rcurve') },
        { t: 'Echo Tuning → Probe End Projection: On, ДП 2,2. Send.', path: ['rootconfig', 'recho', 'rpep', '#pep:1', '#pepdc=2.2', 'x:pep'], ok: (c) => c.s.pep.on && c.s.pep.dc === 2.2 },
        { t: 'Уровень снова 1,40 м. Откуда прибор его взял?', path: ['rootconfig', 'recho', 'rpep'], ask: { o: ['По отражению от конца зонда', 'По поверхности', 'Держит старое значение'], a: 0, no: 'В продукте импульс идёт медленнее, и конец зонда кажется дальше. По этой разнице считают толщину слоя.' } },
        { t: 'Впишите неверную ДП 3 и посмотрите на уровень.', path: ['rootconfig', 'recho', 'rpep', '#pepdc=3', 'x:pep'], ok: (c) => c.s.pep.dc === 3 && Math.abs(c.s.pv - 1.4) > 0.1 },
        { t: 'Верните 2,2.', path: ['rootconfig', 'recho', 'rpep', '#pepdc=2.2', 'x:pep'], ok: (c) => c.s.pep.dc === 2.2 && near(c.s.pv, 1.4, 0.01) },
      ],
      end: 'Точность держится на Probe Length и ДП. Сначала пробуют настроить порог, а этот расчёт оставляют на случай потери поверхности.',
    },
    {
      id: 'l15', g: g6, t: '5300: сброс, перезапуск и восстановление', goal: 'Save Config → Restore Default Settings → Send Config',
      init(c) {
        c.clone.clear();
        Object.assign(c.fresh(2), { l: 0.4, h: 2.4, alarm: 'lo' });
      },
      steps: [
        manual,
        { t: 'Сохраните настройки: Menu → Save Config, имя BACKUP.', u: 'РЭ советует сохранять конфигурацию до любых изменений.', path: ['rootmenu', 'csave', '#cfName=BACKUP', 'cfname'], ok: (c) => c.clone.st.files.length === 1 },
        { t: 'Maintenance → Restore Default Settings.', path: ['rootservice', 'maint', 'rdef', 'x:def'], ok: (c) => c.s.H === 5 },
        { t: 'Прибор показывает чужой уровень. Почему?', path: ['rootconfig', 'rbasic', 'rgeo'], ask: { o: ['Tank Height вернулась к заводским 5 м', 'Отказал зонд'], a: 0, no: 'Сравните Tank Height с высотой ёмкости 3 м.' } },
        { t: 'Верните настройки: Menu → Send Config → BACKUP.', path: (c) => ['rootmenu', 'csend', ...(c.clone.st.sel === 0 ? ['cfpick', 'cfsend'] : ['cfile:0'])], ok: (c) => c.s.H === 3 && c.s.h === 2.4 && !c.clone.st.job },
        { t: 'Перезапустите прибор: Maintenance → Restart Device.', u: 'Пока он стартует, выход стоит на токе аварии.', path: ['rootservice', 'maint', 'rrest', 'x:rest'], ok: (c) => c.s.boot > 0 },
        { t: 'Дождитесь, пока вернётся уровень.', path: ['rootservice', 'vars'], ok: (c) => !(c.s.boot > 0) && c.s.r.status === 'ok' && near(c.s.pv, 1.4, 0.01) },
      ],
      end: 'Файл с того же прибора возвращают целиком, со всеми галочками: тег, зонд и ёмкость те же.',
    },
  ];
})();
