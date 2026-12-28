/*
Уроки «Копирование настроек» и «ТЭКФЛЕКС по HART». Порядок Save Config, Send Config и Offline Config — руководство Trex, §3.14.8, §3.14.9, §3.15.
Что у нового уровнемера своё (тег, высота, зонд, UNZ, патрубок) — РЭ 5300 00809-0100-4530, §5 и прил. B.
*/
const TrexCopy = (() => {
  const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
  const at = (k) => (c) => c.page === k;
  const g8 = '8 · Копирование настроек',
    g9 = '9 · ТЭКФЛЕКС по HART';
  const LOOP = ['rootservice', 'sim', 'loop'],
    TANK = ['rootconfig', 'rbasic'];
  const hook = (o) => TrexHookup.steps(o);
  const free = (what) => [
    { t: 'Отсоедините Trex: Menu → Disconnect.', u: 'Настройки уже у вас, дальше исходный прибор работает без Trex.', path: ['rootmenu', 'disconnect'], ok: (c) => !c.s.online },
    { t: 'Снимите красный щуп: коснитесь его.', path: ['lead:red'], ok: (c) => !c.s.online && !c.s.leads.red },
    { t: 'Снимите чёрный щуп.', path: ['lead:black'], ok: (c) => !c.s.leads.red && !c.s.leads.black },
    ...(what || []),
  ];
  const move = { t: 'Подойдите к новому прибору.', u: 'Он уже смонтирован и запитан, настройки заводские.', path: ['back', 'cfconnect', 'cdev:1'], ok: (c) => !!c.s.spare && c.page === 'connect' };
  const manual = { t: 'Предупредите оператора и переведите контур нового прибора в ручной режим.', u: 'Во время записи ток скачком уйдёт к новой шкале. На объекте этот шаг обязателен.' };
  const auto = { t: 'Сообщите оператору и верните контур в автоматический режим.', u: 'Сначала убедитесь, что показание на экране оператора совпало с прибором.' };
  const save = (n) => [
    { t: 'Menu → Save Config.', u: 'Trex прочитает настройки прибора. Текущие показания в файл не попадают.', path: ['rootmenu', 'csave'], ok: at('cname') },
    { t: 'Введите имя файла ' + n + ' и нажмите OK.', u: 'Имя по тегу: через месяц будет понятно, откуда файл.', path: ['rootmenu', 'csave', '#cfName=' + n, 'cfname'], ok: (c) => c.clone.st.files.some((f) => f.name === n) },
  ];
  const send = [
    { t: 'Menu → Send Config.', path: ['rootmenu', 'csend'], ok: at('clist') },
    { t: 'Выберите сохранённый файл.', path: ['rootmenu', 'csend', 'cfile:0'], ok: (c) => c.page === 'clist' && c.clone.st.sel === 0 },
    { t: 'Нажмите OK.', path: ['cfile:0', 'cfpick'], ok: at('creview') },
  ];
  const go = { t: 'Просмотрите таблицу и нажмите Send. Дождитесь конца передачи.', u: 'Жёлтым отмечено то, что изменится. Пока идёт передача, щупы не трогайте.', path: ['cfsend'], ok: (c) => !!c.clone.st.res && !c.clone.st.res.bad && !c.clone.st.job };
  const loop = (ma, u) => [
    { t: 'Loop Test: задайте ' + String(ma).replace('.', ',') + ' мА и сверьте ток с показанием РСУ.', u, path: [...LOOP, '#ma=' + ma, 'other'], ok: (c) => c.s.fix === ma },
    { t: 'Завершите Loop Test: End Test.', path: [...LOOP, 'end'], ok: (c) => c.s.fix === null },
  ];
  const tag = (t, path) => ({ t: 'Впишите новому прибору его тег: ' + t + '.', u: 'Обозначение берут со схемы и с бирки. Два прибора с одним тегом — частая причина записи не в тот прибор.', path: [...path, 'tag', '#tagEdit=' + t, 'saveTag'], ok: (c) => c.s.tag === t });
  // Исходный прибор с рабочими настройками и новый рядом
  function stand(c, j, k) {
    c.clone.clear();
    const a = c.fresh(j),
      leads = a.leads;
    Object.assign(a, c.ConfigClone.kinds[k].source(), { i: j, leads, probes: 3 });
    TrexHookup.off(a);
    c.clone.pair(j);
    return a;
  }
  // Щупы сразу на новом приборе, файл исходного уже в памяти Trex
  function ready(c, j, k, files) {
    const a = stand(c, j, k);
    c.clone.st.files = files || [c.ConfigClone.capture(a, a.tag)];
    c.clone.turn(1);
    const b = c.clone.pairs[j].a[1];
    Object.assign(b, { leads: TrexHookup.on(), probes: 3, online: true, stack: ['overview'] });
    return b;
  }
  const mark = (keys, t, u) => ({
    t, u,
    path: (c) => ['offline', 'coff', 'cfop:edit', 'cfpick', 'mk:' + (keys.find((k) => c.clone.st.draft?.m[k]) || keys[0])],
    ok: (c) => c.page === 'cedit' && keys.every((k) => !c.clone.st.draft.m[k]),
  });
  const edit = (keys, t, u) => [
    { t: 'HART Offline → Offline Config → Edit Existing.', u: 'Файл правят без прибора. Подключённому прибору эти экраны недоступны.', path: ['offline', 'coff', 'cfop:edit'], ok: (c) => c.page === 'clist' && c.clone.st.op === 'edit' },
    { t: 'Выберите файл и нажмите OK.', path: (c) => (c.clone.st.sel === null ? ['cfile:0'] : ['cfpick']), ok: at('cedit') },
    mark(keys, t, u),
    { t: 'Нажмите Save, оставьте имя и нажмите OK.', u: 'Неотмеченные параметры остаются в файле, но в прибор не уходят.', path: ['cfsave', 'cfname'], ok: at('coff') },
  ];

  // ---------- ТЭКФЛЕКС: значения с листа и клавиши индикатора
  const tekSrc = (c) => {
    c.clone.clear();
    const a = c.fresh(4);
    Object.assign(a, c.tek.second.source(), { i: 4, leads: a.leads, probes: 3 });
    c.tek.noted.rows = null;
    TrexHookup.off(a);
    c.clone.pair(4);
    return a;
  };
  const key = (names, value) => (c) => (c.s.look === 'lcd' ? ['key' + TekMenu.next(c.s, names, value)] : ['tlcd']);
  const PV = ['Переменные HART', 'Перв. перем. (PV)'];
  const set = (t, u, names, value, ok) => ({ t, u, path: key(names, value), ok: (c) => ok(c.s) && !c.s.menu.ask && !c.s.menu.edit });

  return [
    {
      id: 'c5300', g: g8, t: '5300: перенести настройки на новый уровнемер', goal: 'Save Config с LT-301, Send Config в новый, своё вписать вручную',
      init: (c) => stand(c, 2, '5300'),
      steps: [
        ...hook({ red: 'Перед вами исходный уровнемер LT-301. Щуп цепляют за винт клеммы питания.' }),
        { t: 'Сверьте тег и модель: Menu → Device Information.', u: 'Должно быть LT-301, модель 5300. Снимать настройки не с того прибора — обычная ошибка.', path: ['rootmenu', 'id'], ok: at('id') },
        ...save('LT-301'),
        ...free(edit(['tag', 'L', 'hold', 'H', 'mh'], 'Снимите галочки: HART Tag, Probe Length, Hold Off / UNZ, Tank Height, Nozzle Height.', 'У нового уровнемера своя ёмкость, свой зонд и свой патрубок. Остальное одинаково, продукт тот же.')),
        move,
        ...hook({ red: 'Теперь это новый прибор. На бирке над клеммами NEW-LT.' }),
        { t: 'Убедитесь, что подключились к новому: Menu → Device Information.', u: 'Тег NEW-LT, ревизия 4. Файл с ревизией 4 подходит.', path: ['rootmenu', 'id'], ok: (c) => c.page === 'id' && c.s.spare },
        manual,
        ...send,
        go,
        tag('LT-303', ['rootconfig', 'rdev']),
        { t: 'Geometry: впишите высоту ёмкости 2,8 м.', u: 'Её меряют рулеткой от фланца до дна. У исходного была 3 м.', path: [...TANK, 'rgeo', '#rH=2.8', 'rsaveGeo'], ok: (c) => c.s.H === 2.8 },
        { t: 'Mounting Type: Nozzle, диаметр 150, высота 300 мм.', u: 'Патрубок здесь выше, чем у исходного.', path: [...TANK, 'rgeo', 'rmnt', '#mnt:nozzle', '#mid=150', '#mh=300', 'x:mnt'], ok: (c) => c.s.mnt === 'nozzle' && c.s.mh === 300 },
        { t: 'Probe: длина 2,7 м по бирке зонда и UNZ 0,3 м.', u: 'UNZ не меньше высоты патрубка: иначе прибор примет отражение от его кромки за поверхность.', path: [...TANK, 'rprobe', '#rL=2.7', '#rhold=0.3', 'rsaveProbe'], ok: (c) => c.s.L === 2.7 && c.s.hold === 0.3 },
        { t: 'Verify Level: сравните показание с замером.', u: 'Демпфирование 4 с: дайте показанию установиться.', path: [...TANK, 'rver'], ok: (c) => c.page === 'rver' && near(c.s.pv, c.s.level, 0.01) },
        { t: 'Сверьте файл и прибор.', u: 'Отличаться могут только пять строк, которые вы вписали сами.', path: ['rootmenu', 'id', 'cfplate', 'ccheck'], ok: at('ccheck') },
        ...loop(12, 'Точка 12 мА — середина шкалы 0,3–2,5 м.'),
        auto,
      ],
      end: 'Файл переносит общие настройки. Тег, высоту, зонд, UNZ и патрубок вписывают по месту. Подстройки, сделанные на исходном приборе, не копируют.',
    },
    {
      id: 'cbad', g: g8, t: '5300: если перенести всё подряд', goal: 'Чужой тег, чужая UNZ, высота и длина зонда: найти и исправить',
      init: (c) => ready(c, 2, '5300'),
      steps: [
        { t: 'Щупы уже на новом уровнемере, файл LT-301 в Trex. Отправьте его, не снимая галочек: Menu → Send Config.', path: ['rootmenu', 'csend'], ok: at('clist') },
        ...send.slice(1),
        go,
        { t: 'Сравните показание с замером 1,40 м. Прибор показывает около 2,75 м. Почему?', u: 'Echo Curve показывает пик у самого фланца.', path: ['rootconfig', 'rcurve'], ask: { o: ['Продукт поднялся', 'UNZ чужая: виден край патрубка', 'Сломан сенсор'], a: 1, no: 'Уровень не менялся. Посмотрите на первый пик эхограммы: 0,25 м от фланца.' } },
        { t: 'Впишите UNZ 0,3 м.', path: [...TANK, 'rprobe', '#rhold=0.3', 'rsaveProbe'], ok: (c) => c.s.hold === 0.3 },
        { t: 'Теперь около 1,60 м вместо 1,40. Что ещё чужое?', u: 'Level = Tank Height − Distance.', ask: { o: ['Tank Height', 'Damping', 'Порог'], a: 0, no: 'Ошибка постоянная, 0,2 м. Столько же разницы в высоте двух ёмкостей.' } },
        { t: 'Впишите Tank Height 2,8 м.', path: [...TANK, 'rgeo', '#rH=2.8', 'rsaveGeo'], ok: (c) => c.s.H === 2.8 },
        { t: 'Уровень верный. Опорожните ёмкость: ползунок на 0.', path: ['#slider=0'], ok: (c) => c.s.level === 0 && c.s.r.status === 'lost' },
        { t: 'Ёмкость пуста, а прибор в аварии: эхо потеряно. Почему он не узнал пустую ёмкость?', u: 'Пустую ёмкость прибор узнаёт по отражению от конца зонда там, где его ждёт: у Probe Length.', ask: { o: ['Высокий порог', 'Probe Length 2,9 м вместо 2,7', 'Обрыв петли'], a: 1, no: 'Сравните Probe Length в приборе с биркой зонда.' } },
        { t: 'Впишите длину зонда 2,7 м.', path: [...TANK, 'rprobe', '#rL=2.7', 'rsaveProbe'], ok: (c) => c.s.L === 2.7 && c.s.r.status === 'empty' },
        { t: 'Откройте Device Setup. Какой тег у нового прибора?', path: ['rootconfig', 'rdev'], ask: { o: ['LT-301, как у исходного', 'NEW-LT', 'Пустой'], a: 0, no: 'Тег тоже был отмечен и ушёл вместе с остальным.' } },
        tag('LT-303', ['rootconfig', 'rdev']),
        { t: 'Верните уровень 1,4 м и убедитесь, что показание верное.', path: ['#slider=1.4'], ok: (c) => near(c.s.pv, 1.4, 0.01) },
      ],
      end: 'Все четыре ошибки видны не сразу: одна — только на пустой ёмкости, другая — на экране оператора. Поэтому после переноса сверяют каждый параметр монтажа.',
    },
    {
      id: 'c3051', g: g8, t: '3051: перенести настройки на новый датчик', goal: 'Единицы, шкала, уровни NAMUR и Scaled Variable — файлом, ноль — на месте',
      init: (c) => stand(c, 0, '3051'),
      steps: [
        ...hook({ red: 'Перед вами исходный датчик PT-101.' }),
        { t: 'Сверьте тег: Menu → Device Information.', path: ['rootmenu', 'id'], ok: at('id') },
        ...save('PT-101'),
        ...free(edit(['tag'], 'Снимите галочку HART Tag.', 'Датчик стоит на таком же месте, поэтому шкала, единицы и уровни аварии общие. Свой только тег.')),
        move,
        ...hook({ red: 'Новый датчик, тег NEW-PT. Шкала 0–2000 kPa.' }),
        manual,
        ...send,
        go,
        tag('PT-102', ['rootconfig', 'manual']),
        { t: 'Подайте 0 bar: датчик показывает не ноль.', u: 'Сдвиг от монтажа у каждого датчика свой. Подстройка нуля исходного прибора в файл не входит.', path: ['#slider=0'], ok: (c) => c.s.p === 0 && c.s.pv < 4e4 },
        { t: 'Выполните Zero Trim.', path: ['rootservice', 'maint', 'pc', 'zero', 'trim'], ok: (c) => Math.abs(c.s.bias) > 1e4 },
        { t: 'Верните 5 bar. Ток должен стать 12 мА.', path: ['#slider=5'], ok: (c) => c.s.p === 5e5 && near(c.loop.i, 12, 0.06) },
        ...loop(22.5, 'Это верхний ток аварии NAMUR. РСУ должна показать отказ датчика.'),
        { t: 'Сверьте файл и прибор.', path: ['rootmenu', 'id', 'cfplate', 'ccheck'], ok: at('ccheck') },
        auto,
      ],
      end: 'Файл переносит настройки, но не калибровку. Ноль снимают на месте, уровни аварии проверяют током.',
    },
    {
      id: 'cwrong', g: g8, t: 'Файл не подходит: модель и ревизия', goal: 'Почему Trex не отправляет конфигурацию',
      init(c) {
        const K = c.ConfigClone,
          lt = K.capture(K.kinds['5300'].source(), 'LT-301'),
          pt = K.capture(K.kinds['3051'].source(), 'PT-101'),
          old = K.capture(Object.assign(K.kinds['3051'].source(), { rev: 3 }), 'PT-OLD');
        const b = ready(c, 0, '3051', [lt, pt, old]);
        b.rev = 3;
      },
      steps: [
        { t: 'Подключён датчик 3051 ревизии 3. Откройте «Бирка и замеры» и проверьте ревизию.', path: ['rootmenu', 'id', 'cfplate'], ok: at('cfplate') },
        { t: 'Menu → Send Config. Выберите LT-301 и нажмите OK.', path: (c) => (c.page === 'clist' && c.clone.st.sel === 0 ? ['cfpick'] : ['rootmenu', 'csend', 'cfile:0']), ok: (c) => c.page === 'cdeny' && c.clone.st.sel === 0 },
        { t: 'Почему Trex отказал?', ask: { o: ['Файл снят с прибора другого типа', 'Нет питания', 'Прибор защищён от записи'], a: 0, no: 'Файл от 5300, а подключён 3051.' } },
        { t: 'Вернитесь и выберите PT-101.', path: (c) => (c.page === 'clist' && c.clone.st.sel === 1 ? ['cfpick'] : ['back', 'cfile:1']), ok: (c) => c.page === 'cdeny' && c.clone.st.sel === 1 },
        { t: 'Тип тот же, но файл от ревизии 10. Какое правило сработало?', ask: { o: ['Ревизия прибора должна быть той же или новее', 'Ревизии всегда должны совпадать', 'Имя файла не то'], a: 0, no: 'Старый файл в новый прибор отправить можно, новый в старый — нельзя.' } },
        { t: 'Выберите PT-OLD: он снят с ревизии 3.', path: (c) => (c.page === 'clist' && c.clone.st.sel === 2 ? ['cfpick'] : ['back', 'cfile:2']), ok: at('creview') },
        { t: 'В таблице нет Scaled Variable и уровней аварии. Почему?', ask: { o: ['В ревизии 3 таких параметров нет', 'С них сняты галочки'], a: 0, no: 'Файл содержит только то, что есть в описании своей ревизии.' } },
        go,
      ],
      end: 'Если подходящего файла нет, настройки вводят вручную или создают файл нужной ревизии: Offline Config → New.',
    },
    {
      id: 'cfiles', g: g8, t: 'Файлы без прибора: New, Copy, Rename, Delete', goal: 'Заготовка для 3051 и порядок в памяти Trex',
      init(c) {
        c.clone.clear();
        TrexHookup.off(c.fresh(0));
      },
      steps: [
        { t: 'HART Offline → Offline Config → New.', u: 'Щупы не нужны: файл создают заранее, в мастерской.', path: ['offline', 'coff', 'cfnew'], ok: at('cnew') },
        { t: 'Выберите Rosemount 3051, Dev Rev 10 и нажмите OK.', path: ['#cfMaker:Rosemount', '#cfType:3051', '#cfRev:10', 'cfmake'], ok: (c) => c.page === 'cedit' && c.clone.st.draft.kind === '3051' && c.clone.st.draft.rev === 10 },
        { t: 'Откройте Pressure Units, выберите bar и нажмите OK.', u: 'OK сразу ставит галочку. Изменённая строка желтеет.', path: ['par:u', '#cfVal:0', 'cfpar'], ok: (c) => c.page === 'cedit' && c.clone.st.draft.v.u === 'bar' },
        { t: 'Upper Range Value: 16 bar.', path: ['par:h', '#cfVal=16', 'cfpar'], ok: (c) => c.page === 'cedit' && near(c.clone.st.draft.v.h, 16e5, 1) },
        { t: 'Нажмите Save, назовите файл PT-16BAR, OK.', path: ['cfsave', '#cfName=PT-16BAR', 'cfname'], ok: (c) => c.clone.st.files.length === 1 && c.page === 'coff' },
        { t: 'Copy: сделайте копию с именем PT-TEST.', u: 'Копию правят, а исходный файл остаётся образцом.', path: (c) => ['cfop:copy', ...(c.clone.st.sel === null ? ['cfile:0'] : ['cfpick', '#cfName=PT-TEST', 'cfname', 'cfyes'])], ok: (c) => c.clone.st.files.length === 2 && c.page === 'coff' },
        { t: 'Rename: переименуйте копию в PT-104.', path: (c) => ['cfop:rename', ...(c.clone.st.sel !== 1 ? ['cfile:1'] : ['cfpick', '#cfName=PT-104', 'cfname', 'cfyes'])], ok: (c) => c.clone.st.files[1]?.name === 'PT-104' && c.page === 'coff' },
        { t: 'Delete: удалите PT-104.', path: (c) => ['cfop:delete', ...(c.clone.st.sel !== 1 ? ['cfile:1'] : ['cfpick', 'cfyes'])], ok: (c) => c.clone.st.files.length === 1 && c.page === 'coff' },
      ],
      end: 'Файл PT-16BAR можно отправить в любой 3051 с ревизией 10 и новее.',
    },
    {
      id: 'tk1', g: g9, t: 'ТЭКФЛЕКС: что видит Trex без DD', goal: 'Общее описание: переменные, тег, отказ в Save Config',
      init: (c) => TrexHookup.off((c.clone.clear(), c.fresh(4))),
      steps: [
        ...hook({ red: 'Питание и выход 4–20 мА + HART — контакты 1 и 3 колодки, контакт 2 — экран кабеля. Знаки на рисунке условные: сверьтесь со схемой в РЭ, приложение Г.' }),
        { t: 'Прочитайте экран. Что значит generic DD?', u: 'DD — файл описания прибора, его загружают в Trex. В РЭ ТЭКФЛЕКС такого файла нет.', ask: { o: ['У Trex нет описания именно этого прибора', 'Прибор неисправен', 'Нет питания'], a: 0, no: 'Связь есть, но меню общее, одно на все незнакомые приборы.' } },
        { t: 'Configure → Device Setup → Basic Setup.', u: 'Общее меню: тег, единицы, демпфирование, диапазон.', path: ['rootconfig', 'tset', 'tbasic'], ok: at('tbasic') },
        { t: 'Запишите тег LT-305.', u: 'Запись тега — универсальная команда HART, она работает и без DD.', path: ['rootconfig', 'tset', 'tbasic', 'tag', '#tagEdit=LT-305', 'saveTag'], ok: (c) => c.s.tag === 'LT-305' },
        { t: 'Попробуйте Menu → Save Config.', path: ['rootmenu', 'csave'], ok: at('cdeny') },
        { t: 'Как тогда перенести настройки на другой ТЭКФЛЕКС?', ask: { o: ['Выписать с индикатора и повторить вручную', 'Отправить файл от 5300', 'Никак'], a: 0, no: 'Файл другого типа Trex не отправит. Индикатор прибора показывает все настройки.' } },
      ],
      end: 'На ПК настройки ТЭКФЛЕКС сохраняет в файл программа Конфигуратор ТЭКФЛЕКС: Файл → Сохранить параметры устройства. После загрузки в другой прибор параметры записывают в каждом окне отдельно.',
    },
    {
      id: 'tk2', g: g9, t: 'ТЭКФЛЕКС: выписать и повторить', goal: 'Лист настроек, клавиши индикатора, своё базовое смещение',
      init: tekSrc,
      steps: [
        ...hook({ red: 'Исходный уровнемер LT-302. Питание и HART — контакты 1 и 3 колодки.' }),
        { t: 'Откройте «Лист настроек» и нажмите «Выписать настройки».', u: 'На объекте это таблица на бумаге: значения читают с индикатора по одному.', path: ['rootconfig', 'tsheet', 'twrite'], ok: (c) => !!c.tek.noted.rows },
        ...free(),
        { ...move, path: ['cdev:1'] },
        ...hook({ red: 'Новый прибор, тег NEW-TEK.' }),
        manual,
        set('На индикаторе: Настройка → L ЧЭ. Проверьте 2700 мм, выйдите ESC.', 'Длина зонда своя, с бирки. Здесь она уже верная.', ['Настройка', 'L ЧЭ, мм'], 2700, (a) => a.L === 2.7 && a.menu.path?.[0] === 1 && a.menu.cur === 2),
        set('Базовое смещение: −0100 мм.', 'Длина зонда минус высота ёмкости: 2700 − 2800. Переписывать значение исходного прибора нельзя, если ёмкость другая.', ['Настройка', 'Базовое смещение'], -100, (a) => near(a.base, -0.1, 1e-6)),
        set('Диапазон → Максимум: 2500 мм.', 'С листа. Клавиша «−» выбирает разряд, «+» меняет цифру.', [...PV, 'Диапазон', 'Максимум'], 2500, (a) => near(a.h, 2.5, 1e-6)),
        set('Диапазон → Минимум: 0300 мм.', '', [...PV, 'Диапазон', 'Минимум'], 300, (a) => near(a.l, 0.3, 1e-6)),
        set('Время демпфирования: 02 с.', '', [...PV, 'Время демпфирования'], 2, (a) => a.d === 2),
        set('Ток аварии: < 3,8 мА.', '', [...PV, 'Ток аварии'], 1, (a) => a.alarm === 'lo'),
        set('Рефлектограмма → Порог уровня → Ввести: 1500 мВ.', '', ['Рефлектограмма', 'Порог уровня', 'Ввести'], 1500, (a) => a.thr === 1500),
        set('Строб уровня → Ввести: 0200 мм.', '', ['Рефлектограмма', 'Строб уровня', 'Ввести'], 200, (a) => near(a.hold, 0.2, 1e-6)),
        { ...tag('LT-304', ['rootconfig', 'tset', 'tbasic']), u: 'Тег пишет Trex: это универсальная команда.' },
        { t: 'Сверьте лист: все строки с галочкой.', path: ['rootconfig', 'tsheet'], ok: (c) => c.page === 'tsheet' && c.tek.done(c.s) },
        { t: 'Проверьте выход: поднимите уровень до 2,5 м. Должно стать 20 мА.', u: 'Без DD Loop Test недоступен, поэтому выход проверяют изменением уровня.', path: ['#slider=2.5'], ok: (c) => near(c.s.level, 2.5) && near(c.loop.i, 20, 0.1) },
        { t: 'Верните 1,4 м: 12 мА.', path: ['#slider=1.4'], ok: (c) => near(c.s.level, 1.4) && near(c.loop.i, 12, 0.1) },
        auto,
      ],
      end: 'Память помех не переносят: на новом месте её обучают заново, на осушенном зонде. Лист храните вместе с паспортом прибора.',
    },
  ];
})();
