(() => {
  const { init, raw, pct, output, pos, clamp, log, L, eq, ps } = HartModel;
  const $ = (s) => document.getElementById(s),
    F = (x, n = 2) => Number(x).toFixed(n),
    Q = (x) => +F(x, 4),
    U = { bar: 1e5, kPa: 1000, MPa: 1e6 },
    names = ['Rosemount 3051', 'Fisher DVC6200', 'Rosemount 5300'],
    short = ['3051', 'DVC6200', '5300'];
  const icons = {
    wave: 'M2 12h5l3-9 4 18 3-9h5',
    pt: 'M12 16a7 7 0 1 1 .01 0M9 16v3h6v-3m-3 3v3M9 7h6v4H9Z',
    fv: 'M3 13v9l18-9v9zM12 17V8M5 8a7 6 0 0 1 14 0Z',
    lt: 'M4 9v12h16V9M12 6v11M8 2h8v4H8zM4 14h6m4 0h6',
    book: 'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
    info: 'M12 3a9 9 0 1 0 .01 0M12 11v5.500M12 7.500v.1',
    help: 'M12 21C9 19 6 19 2 19V4q6-1 10 2 4-3 10-2v15q-6 0-10 2V6',
    reset: 'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
    cut: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 22V12m3-2v10m3-12v10',
    explode: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    xray: 'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    labels: 'M3 4h9l10 10-8 8L3 11ZM7 8h1',
    big: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    small: 'M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3',
    down: 'M5 9l7 7 7-7',
    up: 'M5 15l7-7 7 7',
    warn: 'M12 3 1 21h22ZM12 10v4m0 3v.2',
    menu: 'M7 5h14M7 12h14M7 19h14M3 5h.2M3 12h.2M3 19h.2',
    overview: 'M2 17a10 10 0 1 1 20 0M12 17l5-8M5 12l2 1m5-9v3m7 6 2-1M4 17h2m12 0h2',
    service:
      'M4 2l4 4-2 2-4-4zM7 7l14 14m-7-5 2-2M3 21l8-8m3-3 1-1a5 5 0 0 1 6-7l-4 4 1 2 4-2a5 5 0 0 1-6 5l-1 1M9 17l-5 5-2-2 5-5',
    config: 'M4 6h4m4 0h8M4 12h10m4 0h2M4 18h3m4 0h9M8 4h4v4H8zM14 10h4v4h-4zM7 16h4v4H7z',
    back: 'M20 12H4m7-7-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    check: 'M3 12l6 6L21 5',
    link: 'M4 8h16l-4-4M20 16H4l4 4',
    bell: 'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20q2 3 4 0',
    exit: 'M5 5l14 14M5 19 19 5',
    volt: 'M12 2.500a9.500 9.500 0 1 0 .01 0M13 6l-5 7h4l-1 5 5-7h-4z',
    send: 'M4 11v9h16v-9M12 15V3M8 7l4-4 4 4',
    pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
    wand: 'M4 20 15 9M17 3v4m-2-2h4M20 10v2m-1-1h2M11 3v2m-1-1h2',
    pause: 'M8 4v16m8-16v16',
    play: 'M6 4v16l13-8z',
  };
  const icon = (k, s = 20) =>
    '<svg width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[k] +
    '"/></svg>';
  const btn = (a, t, c = '') => '<button class="' + c + '" data-a="' + a + '">' + t + '</button>',
    live = (k) => '<span data-v="' + k + '"></span>',
    item = (t, a, v = '') => btn(a, t + '<em>' + v + '</em>' + icon('next', 17), 'list'),
    info = (t, v) => '<div class="info">' + t + '<em>' + v + '</em></div>',
    note = (t, c = '') => '<div class="note ' + c + '">' + t + '</div>',
    act = (t, a) => btn(a, t, 'act'),
    form = (t) => '<div class="form">' + t + '<div class="err" role="alert"></div></div>',
    row = (a, vs, on) =>
      '<div class="row">' + vs.map((v) => btn(a + v, v, on === v ? 'on' : '')).join('') + '</div>';
  let toastTime;
  function toast(t) {
    const e = $('toast');
    e.classList.toggle('near', mode !== 'fold');
    e.textContent = t;
    clearTimeout(toastTime);
    toastTime = setTimeout(() => ($('toast').textContent = ''), 1900);
  }
  // Приборы-дополнения. Каждый — отдельный файл, ui.js о них знает только через эту таблицу:
  // plug[j] = {key, name, short, icon, init(), advance(a, dt), output(a), current(a), status(), vals(), body(k), action(a, {number, fail, set}),
  //   paint(), hist(a), view(), scheme(s), faults(), fault(k), rig: {kind, name, min, max, step, unit, value(), set(v)}, pages, hints}
  // По желанию: build() сцена HartView, cup и face — имя и сцена клеммника для щупов (cup без face — клеммы на сцене самого прибора), lid() крышка снята, closed() клеммы ещё не видны, touch(a) действия руками
  //   ('lid' крышка, 'dip' переключатель на приборе), dip() его положение, changed() есть что отправить, title(k), offline() связь закрыта,
  //   sign(a) строка состояния (сменилась — экран перерисуется), mute() почему прибор молчит, dead() связь оборвалась при живой петле, start() прибор дождался запуска от Trex.
  //   nav — свои клавиши внизу [[страница, подпись]], dd — имя прибора в шапке, ru — надписи Trex по-русски, hint(a) — подсказка к кнопке, hold(a) — меню по долгому нажатию,
  //   paint, status, hist нужны, только если у прибора есть экран Overview и графики.
  //   hart — что писать в строке связи, если версия HART в документах не названа.
  //   copy — [заголовок, пояснение], если Save Config для прибора не показан.
  // output — ток, который прибор считает верным, current — действительный ток до ограничений петли, оба в мА. hist — точка графика 0–20.
  // body возвращает разметку или null (тогда общая страница), action — true, если действие своё. key — клеммник в TrexHookup.specs.
  const plug = {},
    tools = {
      btn, live, item, info, note, act, form, row, icon, F, Q, toast, pages: () => pages,
      dial: (...x) => dial(...x),
      inpt: (...x) => inpt(...x),
      put: (...x) => put(...x),
      needle: (...x) => needle(...x),
      s: () => s,
      p: () => P[i],
      pOf: (a) => P[a.i],
      page: () => page(),
      loop: () => loop,
      log: (t) => log(s, t),
      render: (keep) => render(keep),
      choose: () => choose(i),
      press: (a) => action(a),
    };
  // Русские надписи Trex: руководство пользователя, ред. 3 на русском, §3.4–3.8
  const RU = {
    'Voltage Provided from HART + pwr': 'Напряжение с разъёмов HART + pwr', 'Voltage Detected on HART': 'Напряжение с разъёмов HART', 'Voltage Detected on HART + pwr': 'Напряжение с разъёмов HART + pwr', 'No Voltage Detected': 'Напряжение не обнаружено', 'No Communications': 'Нет связи', 'HART Detected': 'Обнаружена связь по HART',
    'Power Status:': 'Состояние питания:', 'Communication Status:': 'Состояние связи:', 'Connect leads or<br>select below to continue:': 'Чтобы продолжить, подключите провода или выберите следующие варианты:', 'HART Offline': 'HART Офлайн',
    'Do you intend to provide power from the Trex unit?': 'Подать питание от коммуникатора Trex?', 'Are you providing power to a transmitter or positioner?': 'Подать питание на преобразователь или на позиционер?', 'Leads are attached to:': 'Выводы подключены к устройствам:', 'Change Polling Option?': 'Изменить параметры опроса?', 'Poll by Address': 'Опрос по адресу',
    Yes: 'Да', No: 'Нет', Transmitter: 'Преобразователь', Positioner: 'Позиционер', Address: 'Адрес', Next: 'Далее', Cancel: 'Отмена', Retry: 'Повторить', 'HART device not found': 'Устройство не найдено', Exit: 'Выход', Back: 'Назад', Send: 'Отпр.',
  };
  const tr = (t) => (plug[i]?.ru && RU[t]) || t;
  if (typeof Trex644 !== 'undefined') plug[3] = Trex644(tools);
  if (typeof TrexTek !== 'undefined') plug[4] = TrexTek(tools);
  if (typeof TrexTmass !== 'undefined') plug[5] = TrexTmass(tools);
  if (typeof TrexA9 !== 'undefined') Object.assign(plug, { 6: TrexA9(tools, 'adl9'), 7: TrexA9(tools, 'aml9') });
  for (const [j, x] of Object.entries(plug)) {
    names[j] = x.name;
    short[j] = x.short;
    if (x.iconPath) icons[x.icon] = x.iconPath;
  }
  const fresh = (j) => {
    const a = plug[j] ? Object.assign(plug[j].init(), { i: j }) : j === 2 ? LevelModel.init('5300') : init(j);
    if (j === 1) a.dcs = 16;
    a.leads = TrexHookup.on();
    a.probes = 3;
    return a;
  };
  const specOf = (j) => TrexHookup.specs[plug[j]?.key || ['3051', 'dvc', '5300'][j]];
  let S = names.map((_, j) => fresh(j)),
    P = S.map(TrexLoop.init),
    i = 0,
    s = S[i],
    scene,
    slow = false,
    historyT = 0,
    mode = 'split',
    paused = false;
  const pages = {
    overview: 'Overview',
    menu: 'Menu',
    service: 'Service Tools',
    config: 'Configure',
    more: 'More',
    alerts: 'Device Status',
    vars: 'Variables',
    id: 'Device Information',
    manual: 'Manual Setup',
    pv: 'Process Variables',
    pressure: 'Pressure Setup',
    analog: 'Analog Output',
    range: 'Set Range Points',
    units: 'Pressure Units',
    damp: 'Damping',
    sim: 'Simulate',
    loop: 'Loop Test',
    maint: 'Maintenance',
    pc: 'Pressure Calibration',
    zero: 'Zero Trim',
    mode: 'Mode and Protection',
    cal: 'Calibration',
    travel: 'Travel Calibration',
    auto: 'Auto Calibration',
    diag: 'Diagnostics',
    stroke: 'Stroke Valve',
    pr: 'Pressure Variables',
    alertset: 'Alert Setup',
    dev: 'Travel Deviation',
    record: 'Alert Record',
    connect: 'Connect - Select',
    wiz: 'Connect - Select',
    tag: 'HART Tag',
    direction: 'Input Characterization',
    comm: 'Communication',
    guided: 'Guided Setup',
    trend: 'Trends',
    protect: 'Write Protection',
    lower: 'Lower Sensor Trim',
    upper: 'Upper Sensor Trim',
    dactrim: 'Analog Trim',
  };
  let page = () => s.stack.at(-1);
  // Команда на выходной каскад и действительный ток датчика до ограничений петли
  const digital = () => (plug[i] ? plug[i].output(s) : i === 2 ? LevelModel.output(s) : output(s)),
    want = () => (plug[i] ? plug[i].current(s) : HartModel.amps(s, digital()));
  // Ток, который сейчас течёт через прибор, и есть ли у него питание
  let loop = { i: 0, v: 0, powered: true, points: [0, 0, 0], dcs: 0 };
  function advance(dt) {
    if (paused) return;
    dt *= slow ? 0.25 : 1;
    historyT += dt;
    P.forEach((q) => TrexLoop.advance(q, dt));
    clone.advance(dt);
    loop = app.solve();
    if (i === 1) s.I = loop.i / 1000;
    for (const a of S) {
      const calibrating = !!a.cal,
        sign = () => (plug[a.i] ? plug[a.i].sign?.(a) : a.i === 2 ? a.r?.status : a.alert),
        alarm = sign();
      (plug[a.i] || (a.i === 2 ? LevelModel : HartModel)).advance(a, dt);
      if (a === s && calibrating && !a.cal) {
        render();
        toast(a.last === 'Success' ? 'Калибровка завершена' : 'Не достигнуты упоры');
      } else if (a === s && alarm !== sign() && (plug[i] || ['alerts', 'record'].includes(page())) && page() !== 'tedit') render(true);
    }
    for (let a of S) {
      a.hist ??= [];
      if (historyT - (a.time || 0) >= 0.1) {
        a.hist.push(plug[a.i] ? (plug[a.i].hist?.(a) ?? 0) : a.i === 2 ? (a.pv / LevelModel.H) * 20 : a.i ? pos(a) * 100 : a.pv / 1e5);
        if (a.hist.length > 120) a.hist.shift();
        a.time = historyT;
      }
    }
  }
  function status() {
    if (plug[i]) return plug[i].status?.() || '';
    if (i === 2) return s.fix != null ? 'Fixed' : level.bad() ? 'Failure' : LevelModel.pct(s) > 1.001 || LevelModel.pct(s) < -0.001 ? 'Range' : 'Good';
    return i
      ? s.alert
        ? 'Deviation'
        : s.cal
          ? 'Calibrating'
          : s.service
            ? 'Good'
            : 'Out of Service'
      : s.fix != null
        ? 'Fixed'
        : pct(s) > 1 || pct(s) < 0
          ? 'Range'
          : 'Good';
  }
  const P1 = (v) => F(v / U[s.u], s.u === 'MPa' ? 3 : 2),
    pv = () => P1(s.pv) + ' ' + s.u;
  function vals() {
    if (plug[i]) return { ...plug[i].vals(), ...app.vals() };
    if (i === 2) return { ...level.vals(), ...app.vals() };
    const more = app.vals();
    return i
      ? {
          ...more,
          status: status(),
          analog: F(s.I * 1000) + ' mA',
          sp: F(100 * s.sp, 1) + ' %',
          travel: F(100 * pos(s), 1) + ' %',
          drive: F(100 * s.drive, 1) + ' %',
          diff: F(Math.abs(s.sp - pos(s)) * 100, 1) + ' п. п.',
          pa: F(s.pa / 1e5) + ' bar',
          ps: F(ps / 1e5) + ' bar',
          mm: F(s.x * 1000, 1) + ' мм',
          timer: F(Math.min(s.timer, s.delay), 1) + ' с',
          phase: s.cal ? ['Нижний упор', 'Верхний упор', 'Возврат к середине'][s.cal.n] : '—',
          sec: F(s.cal?.total || 0, 1) + ' с',
        }
      : {
          ...more,
          status: status(),
          p: pv(),
          out: F(output(s)) + ' mA',
          percent: F(100 * pct(s), 1) + ' %',
          l: P1(s.l) + ' ' + s.u,
          h: P1(s.h) + ' ' + s.u,
          raw: F(s.p / 1e5) + ' bar',
        };
  }
  function dial(t, k, u, min, max, a) {
    let z = '';
    for (let j = 0; j <= 20; j++) {
      z +=
        '<path d="M17 96h' +
        (j % 5 ? 5 : 10) +
        '" transform="rotate(' +
        j * 9 +
        ' 100 96)" stroke="#566877" stroke-width="' +
        (j % 5 ? 1 : 2) +
        '"/>';
    }
    let numbers = [min, max]
      .map(
        (x, j) =>
          '<text x="' +
          [45, 155][j] +
          '" y="' +
          [83, 83][j] +
          '" text-anchor="middle" font-size="13" font-weight="600" fill="#435365">' +
          Q(x) +
          '</text>',
      )
      .join('');
    return btn(
      a,
      t +
        '<svg viewBox="0 0 200 108"><path d="M17 96a83 83 0 0 1 166 0" fill="none" stroke="#dce4e8" stroke-width="15"/><path id="arc' +
        k +
        '" d="M17 96a83 83 0 0 1 166 0" fill="none" stroke="#1484bd" stroke-width="7" pathLength="100"/>' +
        z +
        numbers +
        '<g id="nd' +
        k +
        '"><path d="M20 96 101 91 109 96 101 101Z" fill="#132c40"/><circle cx="100" cy="96" r="7" fill="#162e43"/><circle cx="100" cy="96" r="2" fill="white"/></g></svg><strong id="num' +
        k +
        '"></strong><span>' +
        u +
        '</span>',
      'dial',
    );
  }
  function needle(k, v, m, n, d) {
    if (!$('nd' + k)) return;
    let f = clamp((v - m) / (n - m));
    $('nd' + k).setAttribute('transform', 'rotate(' + f * 180 + ' 100 96)');
    $('arc' + k).setAttribute('stroke-dasharray', 100 * f + ' 101');
    $('num' + k).textContent = F(v, d);
  }
  function paint() {
    let v = vals();
    document.querySelectorAll('[data-v]').forEach((x) => {
      if (x.textContent !== v[x.dataset.v]) x.textContent = v[x.dataset.v];
    });
    if ($('health')) {
      let b = $('health'),
        t = status();
      if (b.dataset.s !== t) {
        b.dataset.s = t;
        const red = s.alert || ['Range', 'Failure', 'Failed'].includes(t);
        b.className = t === 'Good' ? '' : red ? 'bad' : 'notice';
        $('statIcon').innerHTML = icon(t === 'Good' ? 'check' : red ? 'warn' : 'link');
      }
    }
    if (plug[i]) plug[i].paint?.();
    else if (i === 2) {
      needle(1, s.pv, 0, LevelModel.H, 3);
      needle(2, digital(), 4, 20, 2);
      const plot = $('echo');
      if (plot) {
        const key = [s.r?.d, s.r?.status, s.thr, s.hold, s.atc?.length, s.product, s.level, s.obstacle?.d].join();
        if (plot.dataset.key !== key) {
          plot.dataset.key = key;
          plot.innerHTML = EchoPlot(s, { ink: '#16283a', muted: '#4c6174', line: '#c5d2dd', wave: '#0f6fb0', thr: '#b05a00', good: '#0a7a58' });
        }
      }
    } else if (i) {
      needle(1, s.sp * 100, 0, 100, 1);
      needle(2, pos(s) * 100, 0, 100, 1);
    } else {
      needle(1, s.pv / U[s.u], s.l / U[s.u], s.h / U[s.u], s.u === 'MPa' ? 3 : 2);
      needle(2, output(s), 4, 20, 2);
    }
    if (plug[i]?.nav) {
      const box = $('content'), t = new Date().toTimeString().slice(0, 5);
      $('screen').classList.toggle('more', box.scrollHeight - box.clientHeight - box.scrollTop > 6);
      if ($('clock').textContent !== t) $('clock').textContent = t;
    }
    const r = i === 1 ? F(pos(s) * 100, 1) : F(loop.i),
      u = i === 1 ? '%' : 'мА',
      msg = (i === 1 ? 'Ход клапана' : 'Ток петли') + '<b>' + r + ' <i>' + u + '</i></b>';
    if ($('readout').dataset.key !== r + u) {
      $('readout').dataset.key = r + u;
      $('readout').innerHTML = msg;
    }
    let mini = s.online ? s.tag + ' · ' + r + ' ' + u : 'Offline';
    if ($('mini').textContent !== mini) $('mini').textContent = mini;
    let bell = $('bar').querySelector('[data-a=alerts]');
    if (bell) bell.classList.toggle('bad', !!s.alert || ['Range', 'Failure', 'Failed'].includes(status()));
    if ($('progress')) $('progress').style.width = 100 * clamp(pos(s)) + '%';
    if ($('plot'))
      $('plot').setAttribute(
        'points',
        (s.hist || []).map((x, j) => [j * 3, 128 - clamp(x / (i === 1 ? 100 : 20)) * 120].join(',')).join(' '),
      );
    if (i === 2) s.view = level.bad() ? 'Err|' + ({ probe: 'PROBE', boot: 'START' }[s.r.status] || 'NO ECHO') : F(s.pv, 3) + '|m';
    if (plug[i]) s.view = plug[i].view();
    if (!loop.powered) s.view = ' |';
    show();
    if ((ticks = (ticks + 1) % 3) === 0) {
      course.tick();
      stage();
    }
  }
  // Урок при развёрнутом Trex: на шаг у прибора (щупы, крышка, ползунок) стенд открывается сам, потом Trex снова на весь экран
  let later = false;
  const handsOn = () => course.active && (course.target?.closest('#left') || (near() && (s.probes !== 3 || plug[i]?.closed?.())));
  function stage() {
    const need = handsOn();
    if (need && mode === 'big') {
      layout('split');
      later = true;
    } else if (later && !need && !near()) layout(course.active ? 'big' : mode);
    // Trex свёрнут, а шаг на его экране: подсвечиваем «Развернуть»
    $('fold').classList.toggle('courseHint', mode === 'fold' && course.lost);
  }
  // Щупы видно, пока Trex ищет прибор, и по пункту «Щупы на приборе»: тогда сцена показывает клеммник вплотную
  const near = () => (!s.online && ['connect', 'wiz'].includes(page())) || s.look === 'leads',
    hooked = () => near() && !plug[i]?.closed?.();
  const lidKey = document.createElement('button');
  lidKey.id = 'lidKey';
  lidKey.dataset.a = 'lid';
  $('scene').append(lidKey);
  // Решение одно на кадр: крышка уходит по времени, и два вопроса подряд могли дать разный ответ — кнопки клемм для ещё не показанной сцены
  let clipsOpen = false;
  function show() {
    clipsOpen = hooked();
    const lid = plug[i]?.closed && near() && mode !== 'big';
    if (lidKey.hidden === !!lid) lidKey.hidden = !lid;
    if (lid && lidKey.className !== (clipsOpen ? 'open' : '')) lidKey.className = clipsOpen ? 'open' : '';
    if (lid) {
      const t = plug[i].lid() ? 'Закрыть крышку' : 'Снять крышку';
      if (lidKey.textContent !== t) lidKey.textContent = t;
    }
    const spec = specOf(i),
      n = clipsOpen ? cups[spec.view] : i;
    if (plug[i]) s.near = near();
    document.body.classList.toggle('clips', near());
    scene?.update(n ?? i, s);
    hook.update();
  }
  let ticks = 0;
  const inpt = (t, id, v, unit = '') =>
    '<label>' +
    t +
    (unit ? ' · ' + unit : '') +
    '<input autocomplete="off" type="text" inputmode="decimal" id="' +
    id +
    '" value="' +
    v +
    '"></label>';
  const put = (t, k) => info(t, live(k)),
    modeStr = () => (s.service ? 'In Service' : 'Out of Service'),
    prot = () => (s.protected ? 'Protected' : 'Not Protected');
  const motion = () =>
    put('Travel Target', 'sp') +
    put('Travel', 'travel') +
    '<div class="meter"><div id="progress"></div></div>' +
    put('Stem', 'mm') +
    put('Pressure A', 'pa');
  const guard = () =>
    s.service
      ? note('Для процедуры нужен режим Out of Service.', 'warn') +
        item('Mode and Protection', 'mode', modeStr())
      : s.protected
        ? note('Активна защита от записи.', 'warn') + item('Write Protection', 'protect')
        : null;
  const tools5300 = { ...tools, M: LevelModel, status };
  const level = TrexLevel(tools5300);
  // Файлы конфигураций и второй прибор рядом, дополнительные операции 3051 и 5300
  const clone = TrexClone({
    ...tools,
    i: () => i,
    seconds: Object.fromEntries(Object.entries(plug).filter(([, x]) => x.second).map(([j, x]) => [j, x.second])),
    ru: () => plug[i]?.nav && plug[i].dd,
    copies: () => Object.fromEntries(Object.entries(plug).map(([j, x]) => [j, x.copy])),
    swap(j, a, p) {
      S[j] = a;
      P[j] = p;
      choose(j);
    },
    run: (a, dt) => (plug[a.i] || (a.i === 2 ? LevelModel : HartModel)).advance(a, dt),
  });
  const extra = TrexExtra({ ...tools5300, i: () => i, H: HartModel, U });
  const app = TrexLoopApp({
    ...tools5300,
    T: TrexLoop,
    i: () => i,
    p: () => P[i],
    loop: () => app.solve(),
    want: () => want(),
    toast,
    log: (t) => log(s, t),
    render: (keep) => render(keep),
    faults: () =>
      (plug[i]
        ? plug[i].faults()
        : i === 2
        ? Object.entries(LevelModel.faults).map(([k, t]) => [k, t, s.fault === k])
        : i
          ? [['stick', 'Клин штока', s.fault]]
          : [
              ['zero', 'Сдвиг нуля +0,25 bar', s.fault],
              ['span', 'Наклон сенсора +2 %', s.span !== 1],
              ['dac', 'Погрешность токового выхода', s.dac.z !== 0],
            ]
      ).concat([
        ['cut1', 'Обрыв: шкаф — коробка', P[i].cut === 1],
        ['cut2', 'Обрыв: коробка — прибор', P[i].cut === 2],
      ]),
  });
  Object.assign(pages, level.pages, app.pages, clone.pages, extra.pages, ...Object.values(plug).map((x) => x.pages));
  // Номера сцен клеммников в HartView; заполняются, когда 3D построено
  const cups = {};
  // Щуп сняли или переставили: пересчитываем s.probes, связь и питание от Trex
  function rewire() {
    const p = P[i],
      c = TrexHookup.check(specOf(i), s.leads, { wires: p.wires, on: p.on });
    s.probes = c.probes;
    p.wrong = c.reversed;
    return c;
  }
  function clip(c, id) {
    const other = c === 'red' ? 'black' : 'red';
    if (id && s.leads[other] === id) s.leads[other] = null;
    s.leads[c] = id;
    const r = rewire(),
      p = P[i],
      gone = !(s.probes === 3 && s.leads.red !== s.leads.black);
    if (gone && p.on) {
      Object.assign(p, { on: false, src: null, goal: null, quiet: false, ask: '' });
      toast('Щуп снят: Trex выключил питание прибора');
    }
    if (gone && s.online) {
      drop();
      toast('Связь потеряна: щуп снят с клеммы');
    } else if (id && r.why && s.leads.red && s.leads.black) toast(r.why);
    loop = app.solve();
    render(true);
  }
  // Связи нет: экран Connect - Select
  function drop() {
    s.online = false;
    s.fix = s.dt = null;
    plug[i]?.offline?.();
    s.stack = ['connect'];
  }
  const hook = TrexHookup.view({
    host: $('scene'),
    get: () => ({
      open: clipsOpen && mode !== 'big',
      key: i + '|' + (plug[i]?.key || ''),
      spec: specOf(i),
      leads: s.leads,
      wires: P[i].wires,
      on: P[i].on,
      ext: P[i].ext,
      dip: plug[i]?.dip?.(),
      flat: !scene || scene.flat || cups[specOf(i).view] === undefined,
      at: scene && !scene.flat && cups[specOf(i).view] !== undefined ? (p) => scene.at(cups[specOf(i).view], p.at) : null,
    }),
    move: clip,
    jack(k) {
      if (P[i].on) return toast('Сначала выключите питание прибора от Trex');
      P[i].wires = k;
      rewire();
      render(true);
    },
  });
  // Что показывает Connect - Select (руководство Trex, с. 56, 58–60)
  function found() {
    const c = rewire(),
      p = P[i],
      volts = c.probes === 3 && s.leads.red !== s.leads.black && loop.v > 0.5 && p.wires !== 'ma',
      where = p.wires === 'pwr' ? 'HART + pwr' : 'HART',
      why = c.why || (!loop.powered ? 'На клеммах нет напряжения: прибор без питания, HART молчит.' : plug[i]?.mute?.() || (p.wires === 'pwr' && !p.on ? 'Петля запитана снаружи, а провода стоят в гнёздах HART + pwr. Переставьте их в HART.' : ''));
    return { ok: !why, why, power: p.on ? 'Voltage Provided from HART + pwr' : volts ? 'Voltage Detected on ' + where : 'No Voltage Detected', comm: why ? 'No Communications' : 'HART Detected' };
  }
  const wizard = {
    power: { t: 'Do you intend to provide power from the Trex unit?', u: 'Trex будет сам питать прибор? «No», если петлю питает шкаф.', o: [['yes', 'Yes'], ['no', 'No']] },
    kind: { t: 'Are you providing power to a transmitter or positioner?', u: 'Датчик или позиционер?', o: [['tx', 'Transmitter'], ['pos', 'Positioner']] },
    lead: { t: 'Leads are attached to:', u: 'К чему подключены щупы?', o: [['tx', 'Transmitter'], ['pos', 'Positioner']] },
    poll: { t: 'Change Polling Option?', u: 'Прибор с адресом опроса 0 искать по-другому не нужно.', o: [['yes', 'Yes'], ['no', 'No']] },
    addr: { t: 'Poll by Address', u: 'Адрес опроса 0–63.' },
  };
  // Ответы мастера подключения. Возвращает текст отказа или пусто
  function link() {
    const p = P[i],
      w = s.wiz || {};
    loop = app.solve();
    if (w.power) {
      const c = rewire();
      if (c.probes !== 3 || s.leads.red === s.leads.black) return c.why;
      if (p.wires !== 'pwr') return 'Для питания прибора переставьте провода в гнёзда HART + pwr.';
      if (loop.v >= 8) return 'Voltage detected. Петля уже запитана: ' + F(loop.v, 1) + ' В. Trex не даст питание, пока прибор не отключён от петли.';
      if (c.reversed) return 'Питания нет: красный щуп нужен на «+», чёрный на «−».';
      if ((w.kind === 'pos') !== (i === 1)) return i === 1 ? 'К Trex подключён позиционер, выберите Positioner.' : 'К Trex подключён датчик, выберите Transmitter.';
      const no = TrexLoop.power(p, loop);
      if (no) return no;
      if (i === 1) p.src = p.goal = 4;
      plug[i]?.start?.();
      loop = app.solve();
      return loop.powered ? '' : 'Прибор не запустился.';
    }
    const f = found();
    if (!f.ok) return f.why;
    if ((s.poll || 0) !== (w.addr || 0)) return 'По адресу ' + (w.addr || 0) + ' никто не отвечает. У прибора другой адрес опроса: выберите ' + tr('Change Polling Option?').replace('?', '') + ' → ' + tr('Yes') + '.';
    return '';
  }
  function connect() {
    const no = link();
    if (no) {
      s.wiz = { ...(s.wiz || {}), q: 'fail', no };
      s.stack = ['connect', 'wiz'];
      return render();
    }
    s.wiz = null;
    s.online = true;
    s.look = null;
    s.stack = ['overview'];
    log(s, P[i].on ? 'HART · питание от Trex' : 'HART · связь установлена');
    render();
  }
  function fault(k) {
    if (/^cut\d/.test(k)) {
      const n = +k.slice(3);
      P[i].cut = P[i].cut === n ? null : n;
    } else if (plug[i]) plug[i].fault(k);
    else if (i === 2) LevelModel.setFault(s, k);
    else if (k === 'span') s.span = s.span === 1 ? 1.02 : 1;
    else if (k === 'dac') s.dac = s.dac.z ? { z: 0, g: 1 } : { z: 0.12, g: 0.99 };
    else s.fault = !s.fault;
  }
  // Подстройка аналогового выхода: эталон в петле, 4 мА, затем 20 мА
  const dactrim = () => {
    const n = s.dt?.n || 0;
    return (
      (n ? '<div class="hold">Fixed · ' + F(s.fix) + ' mA' + btn('dtend', 'Abort') + '</div>' : '') +
      put('Эталонный миллиамперметр', 'meter') +
      (n === 0
        ? note('Переведите контур в ручной режим и включите эталонный миллиамперметр в петлю. Прибор по очереди выдаст 4 и 20 мА.', 'warn') + form(act('Start Trim', 'dt0'))
        : n < 3
          ? note('Прибор выдаёт ' + (n === 1 ? 4 : 20) + ' мА. Впишите показание эталона.') + form(inpt('Показание эталона', 'ref', '', 'mA') + act('Send', 'dt' + n))
          : note('Проверка: ' + F(s.fix) + ' мА. Показание эталона должно совпасть.', 'success') +
            form('<div class="row">' + btn('dtc4', '4 мА') + btn('dtc20', '20 мА') + '</div>' + act('Вернуть измерение', 'dtend')))
    );
  };
  const sensorTrim = (up) =>
    put('Давление стенда', 'raw') +
    put('Показание', 'p') +
    form(inpt('Точное давление эталона', 'ref', '', s.u) + act('Send', up ? 'upTrim' : 'lowTrim')) +
    note(
      up
        ? 'Подайте эталонное давление у верхнего предела и дождитесь установления. Верхняя подстройка меняет наклон характеристики. Сначала выполняют нижнюю.'
        : 'Подайте эталонное нижнее давление. Нижняя подстройка сдвигает характеристику. Её всегда делают первой.',
    );
  function body(k) {
    const own = app.body(k) ?? clone.body(k) ?? extra.body(k) ?? (plug[i] ? plug[i].body(k) : i === 2 ? level.body(k) : null);
    if (own) return own;
    switch (k) {
      case 'dactrim':
        return dactrim();
      case 'lower':
      case 'upper':
        return sensorTrim(k === 'upper');
      case 'overview':
        return (
          '<div class="tilepair">' +
          btn(
            'alerts',
            'Device<b id="health">' +
              '<span id="statIcon">' +
              icon('check') +
              '</span>' +
              live('status') +
              '</b>',
          ) +
          btn('comm', 'Communications<b>' + icon('link') + 'Polled</b>') +
          '</div><div class="dials">' +
          (i === 2
            ? dial('Level', 1, 'm', 0, LevelModel.depth(s), 'vars') + dial('Analog Output', 2, 'mA', 4, 20, 'rao')
            : i
            ? dial('Setpoint', 1, '%', 0, 100, 'vars') + dial('Travel', 2, '%', 0, 100, 'vars')
            : dial('Pressure', 1, s.u, s.l / U[s.u], s.h / U[s.u], 'pressure') +
              dial('Analog Output', 2, 'mA', 4, 20, 'analog')) +
          '</div>' +
          btn('more', 'More ' + icon('next', 17), 'more')
        );
      case 'more':
      case 'vars':
        return (
          (i
            ? put('Analog Input', 'analog') +
              put('Setpoint', 'sp') +
              put('Travel', 'travel') +
              put('Drive Signal', 'drive') +
              item('Pressure Variables', 'pr', live('pa'))
            : put('Primary Variable', 'p') +
              put('Analog Output', 'out') +
              put('Percent of Range', 'percent') +
              put('Upper Range Value', 'h') +
              put('Lower Range Value', 'l')) + item('Device Information', 'id')
        );
      case 'pr':
        return (
          put('Supply Pressure', 'ps') +
          put('Pressure A', 'pa') +
          note('Односторонний привод. Давление A открывает клапан, пружина закрывает.')
        );
      case 'id':
        return (
          info('Manufacturer', i ? 'Fisher Controls' : 'Rosemount') +
          info('Model', i ? 'DVC6200 HW2' : '3051T') +
          info('HART Tag', s.tag) +
          info('Universal Revision', '7') +
          (i ? info('Device Revision', '3') + info('Instrument Level', 'AD') : '') +
          note('Учебный профиль. Дерево меню воспроизведено по руководству, оригинальный DD не загружен.') +
          item('Документация', 'help')
        );
      case 'comm':
        return (
          info('Protocol', 'HART 7') +
          info('Communication', 'Polled') +
          info('Polling Address', '0') +
          item('Disconnect', 'disconnect')
        );
      case 'menu':
        return (
          item('Уроки', 'lessons', course.passed() + ' / ' + course.count) +
          item('Диагностика токовой петли', 'app') +
          (i === 1 ? item('Задание «Клин на 32 %»', 'exercise') : '') +
          item('Неисправности стенда', 'faults') +
          (plug[i]?.nav ? '' : item('Device Information', 'id', s.tag)) +
          item('Щупы на приборе', 'leads', s.look === 'leads' ? 'показаны' : '') +
          item('Выбрать прибор', 'devices', names[i]) +
          item('Журнал стенда', 'record') +
          item('Режим стенда', 'speed', slow ? '× 0.25' : '× 1') +
          item(paused ? 'Продолжить расчёт' : 'Пауза', 'pause') +
          item('Справка и источники', 'help')
        );
      case 'connect': {
        const f = found();
        return (
          '<div class="linkState"><div class="' + (/^No/.test(f.power) ? '' : 'yes') + '"><small>' + tr('Power Status:') + '</small>' + icon('volt', 34) + '<b>' + tr(f.power) + '</b></div><div class="' + (f.ok ? 'yes' : '') + '"><small>' + tr('Communication Status:') + '</small>' + icon('link', 34) + '<b>' + tr(f.comm) + '</b></div></div>' +
          '<p class="linkAsk">' + tr('Connect leads or<br>select below to continue:') + '</p><div class="linkKeys">' +
          btn('online', '<i>HART</i>HART', f.ok ? 'ready' : '') +
          btn('offline', '<i>HART</i>' + tr('HART Offline')) +
          '</div>' +
          (f.why ? note(f.why, 'warn') : '') +
          item('Диагностика токовой петли', 'app') +
          item('Неисправности стенда', 'faults')
        );
      }
      case 'wiz': {
        const w = s.wiz || {},
          q = wizard[w.q];
        if (w.q === 'fail') return note(tr('HART device not found'), 'warn') + note(w.no) + form(act(tr('Retry'), 'online') + btn('wz:back', tr('Cancel'), 'soft'));
        return (
          '<div class="wizAsk">' + tr(q.t) + '</div>' + (plug[i]?.ru && w.q !== 'addr' ? '' : note(q.u)) +
          (w.q === 'addr'
            ? form(inpt(tr('Address'), 'wzAddr', w.addr || 0) + act(tr('Next'), 'wz:addr'))
            : '<div class="wizKeys">' + q.o.map(([k, t]) => btn('wz:' + k, tr(t))).join('') + '</div>')
        );
      }
      case 'config':
        return (
          item('Guided Setup', 'guided') +
          item('Manual Setup', 'manual') +
          (i ? item('Alert Setup', 'alertset') + item('Calibration', 'cal') : '')
        );
      case 'guided':
        return i
          ? item('Auto Calibration', 'auto')
          : item('Basic Setup', 'range') + item('Damping', 'damp', s.d + ' s') + item('Zero Trim', 'zero');
      case 'manual':
        return i
          ? item('Mode and Protection', 'mode', modeStr()) +
              item('Instrument · HART Tag', 'tag', s.tag) +
              item('Действие входа стенда', 'direction', s.rev ? 'Обратное' : 'Прямое')
          : item('Process Variables', 'pv') +
              item('Analog Output', 'analog') +
              item('Device Information · Tag', 'tag', s.tag);
      case 'direction':
        return (
          note(
            'Учебная характеристика задания. Механический ноль и направление действия пружины сохраняются.',
          ) +
          item('4 → 20 mA', 'direct', '0 → 100 %') +
          item('4 → 20 mA', 'reverse', '100 → 0 %')
        );
      case 'tag':
        return form(
          '<label>HART Tag<input id="tagEdit" maxlength="8" value="' +
            s.tag +
            '"></label>' +
            act('Send', 'saveTag'),
        );
      case 'pv':
        return item('Pressure Setup', 'pressure', live('p'));
      case 'pressure':
        return (
          put('Pressure', 'p') +
          item('Upper Range Value', 'range', live('h')) +
          item('Lower Range Value', 'range', live('l')) +
          item('Pressure Units', 'units', s.u) +
          item('Damping', 'damp', s.d + ' s') +
          item('AO Transfer Function', 'xfer', s.xf === 'sqrt' ? 'Square Root' : 'Linear')
        );
      case 'units':
        return Object.keys(U)
          .map((u) => item(u, 'unit' + u, s.u === u ? '✓' : ''))
          .join('');
      case 'damp':
        return form(inpt('Damping', 'd', s.d, '(0–30 s)') + act('Send', 'saveD'));
      case 'analog':
        return (
          item('Set Range Points', 'range', P1(s.l) + ' … ' + P1(s.h) + ' ' + s.u) +
          item('Readings', 'vars', live('out'))
        );
      case 'range':
        return (
          put('Primary Variable', 'p') +
          form(
            inpt('Upper Range Value (20 mA)', 'urv', Q(s.h / U[s.u]), s.u) +
              inpt('Lower Range Value (4 mA)', 'lrv', Q(s.l / U[s.u]), s.u) +
              row(
                'upper',
                [5, 10, 20].map((v) => Q((v * 1e5) / U[s.u])),
              ) +
              act('Send', 'send'),
          ) +
          note(
            'Быстрые значения меняют верхний предел. Диапазон стенда 0–20 bar, минимальный интервал 0,1 bar.',
          )
        );
      case 'service':
        return i
          ? item('Device Status', 'alerts', live('status')) +
              item('Alert Record', 'record') +
              item('Diagnostics', 'diag') +
              item('Variables', 'vars')
          : item('Active Alerts', 'alerts', live('status')) +
              item('Variables', 'vars') +
              item('Trends', 'trend') +
              item('Maintenance', 'maint') +
              item('Simulate', 'sim');
      case 'trend':
        return (
          (i === 2 ? put('Level', 'level') : put('Pressure', 'p')) +
          '<svg viewBox="0 0 360 140" style="background:#102641;width:100%"><path d="M0 8H360M0 68H360M0 128H360" stroke="#49627a"/><polyline id="plot" stroke="#54ddff" fill="none" stroke-width="2"/></svg>' +
          note('Шкала ' + (i === 2 ? '0–3 м' : '0–20 bar') + '. История до 12 секунд расчёта.')
        );
      case 'maint':
        return item('Pressure Calibration', 'pc') + item('Analog Calibration', 'dactrim') + item('Security', 'protect', prot());
      case 'pc':
        return item('Upper Sensor Trim', 'upper') + item('Lower Sensor Trim', 'lower') + item('Zero Trim', 'zero') + put('Pressure', 'p');
      case 'zero':
        return (
          put('Давление стенда', 'raw') +
          put('Показание', 'p') +
          note('Подайте 0 bar на виртуальный датчик. Коррекция сдвинет ноль без изменения диапазона.') +
          form(act('Apply Zero Trim', 'trim'))
        );
      case 'sim':
        return item('Loop Test', 'loop', live('out'));
      case 'loop':
        return (
          (s.fix != null
            ? '<div class="hold">Fixed · ' + live('out') + btn('end', 'End Test') + '</div>'
            : put('Analog Output', 'out')) +
          (i === 2 ? put('Level', 'level') : put('Pressure', 'p')) +
          put('Ток в петле', 'meter') +
          note(
            'Фиксация тока действует только в виртуальной петле. Для возврата к измерению нажмите End Test.',
          ) +
          form(
            row('ma', [4, 8, 12, 16, 20], s.fix) +
              inpt('Other', 'ma', s.fix ?? 12, 'mA') +
              act('Set Output', 'other') +
              (s.fix != null ? '' : act('End Test', 'end')),
          )
        );
      case 'mode':
        return (
          item('Instrument Mode', 'toggleMode', modeStr()) +
          item('Write Protection', 'protect', prot()) +
          note(
            'Нажмите Instrument Mode для смены режима. В Out of Service стенд удерживает последнее положение до новой команды.',
          )
        );
      case 'protect':
        return (
          info('Write Protection', prot()) +
          form(act(s.protected ? 'Нажать кнопку на виртуальном приборе' : 'Protect', 'lock'))
        );
      case 'alertset':
        return item('Travel Deviation', 'dev', s.threshold + ' %');
      case 'dev':
        return form(
          inpt('Travel Deviation Alert Point', 'threshold', s.threshold, '%') +
            inpt('Travel Deviation Time', 'delay', s.delay, 's') +
            inpt('Travel Alert Deadband', 'db', s.db, '%') +
            note(
              'Сброс тревоги происходит, когда отклонение становится меньше порога за вычетом зоны возврата.',
            ) +
            act('Send', 'saveAlert'),
        );
      case 'cal':
        return item('Travel Calibration', 'travel') + item('Mode and Protection', 'mode', modeStr());
      case 'travel':
        return item('Auto Calibration', 'auto') + info('Last AutoCal Status', s.last);
      case 'auto':
        return s.cal
          ? note('Auto Calibration · ' + live('phase') + ' · ' + live('sec'), 'success') +
              motion() +
              form(act('Abort', 'abort'))
          : (guard() ||
              note(
                'Полный ход виртуального клапана. Учебный цикл ищет два упора. На реальном оборудовании возможен опасный ход клапана.',
                'warn',
              ) + form(act('Start Auto Calibration', 'start'))) + info('Last AutoCal Status', s.last);
      case 'diag':
        return item('Stroke Valve', 'stroke');
      case 'stroke':
        return (
          guard() ||
          motion() +
            form(row('go', [0, 25, 50, 75, 100], Q(s.hold * 100)) + act('Return In Service', 'resume'))
        );
      case 'record':
        return s.events.length
          ? s.events.map((t, j) => info('#' + (s.events.length - j), t)).join('')
          : note('Записей пока нет.');
      case 'alerts':
        return (
          (i
            ? (s.alert ? note('Travel Deviation Alert', 'warn') : note('No active alerts', 'success')) +
              put('Travel Target', 'sp') +
              put('Travel', 'travel') +
              put('Отклонение', 'diff') +
              put('Время превышения', 'timer') +
              item('Travel Deviation', 'dev', s.threshold + ' % / ' + s.delay + ' s') +
              item('Pressure Variables', 'pr', live('pa'))
            : put('Status', 'status') +
              put('Pressure', 'p') +
              put('Percent of Range', 'percent') +
              put('Analog Output', 'out') +
              note('Смещение нуля может не вызывать тревогу. Сравните PV с известным давлением.')) +
          item('Журнал', 'record')
        );
    }
  }
  function render(keep) {
    loop = app.solve();
    const inner = $('content').firstElementChild ? $('content').scrollTop : 0;
    let k = page(),
      main = s.stack.length === 1;
    const own = plug[i]?.nav, name = clone.title(k) || plug[i]?.title?.(k) || pages[k];
    $('screen').classList.toggle('dd', !!own);
    $('link').textContent = s.online && loop.powered ? '● ' + (plug[i]?.hart || 'HART 7') : 'Offline';
    // «Онлайн режим»: шапка из трёх строк, без колокольчика, внизу две клавиши из четырёх
    $('bar').innerHTML =
      btn(main ? 'disconnect' : 'back', icon(own || main ? 'exit' : 'back') + tr(main ? 'Exit' : 'Back')) +
      btn(
        !s.online ? 'devices' : own ? 'dtag' : 'id',
        own ? (s.online ? '<small>' + plug[i].dd + '</small><small>' + s.tag + '</small><strong>' + name + '</strong>' : '<strong>' + plug[i].title('connect') + '</strong><small>' + plug[i].title('wiz') + '</small>')
          : '<small>' + names[i] + ' · ' + s.tag + '</small><strong>' + name + '</strong>',
        'title',
      ) +
      (s.online && !own ? btn('alerts', icon('bell') + 'Alerts') : '') +
      (s.online && k !== 'tsend' && plug[i]?.changed?.() ? btn('snd', icon('send') + tr('Send'), 'sendKey') : '');
    $('nav').innerHTML = (own || ['menu', 'overview', 'service', 'config'].map((n) => [n, pages[n]]))
      .map(([n, t]) => btn('root' + n, icon(n, 24) + t, s.stack[0] === n ? 'active' : ''))
      .join('') + (own ? '<i></i><i></i>' : '');
    $('nav').style.display = s.online ? '' : 'none';
    let prefix = paused ? '<div class="hold">Пауза ' + btn('pause', 'Продолжить') + '</div>' : '';
    if (s.online && !['loop', 'dactrim', 'app', 'method'].includes(k) && s.fix != null)
      prefix += '<div class="hold">Loop Test · ' + live('out') + btn('end', 'End Test') + '</div>';
    if (s.online && s.cal && k !== 'auto')
      prefix += '<div class="hold">' + live('phase') + btn('auto', 'AutoCal') + '</div>';
    $('content').innerHTML = prefix + clone.extend(k, extra.extend(k, body(k)));
    $('content').scrollTop = keep === true ? inner : 0;
    paint();
  }
  function adjust(v) {
    const slider = $('slider');
    slider.value = v;
    v = +slider.value;
    if (plug[i]) rig[i].set(v);
    else if (i === 2) s.level = v;
    else if (i) s.dcs = v;
    else s.p = v * 1e5;
    if (i === 1) s.I = (loop = app.solve()).i / 1000;
    $('val').textContent = rig[i].unit ? F(v, 1) + ' ' + rig[i].unit : F(v) + (i === 2 ? ' м' : i ? ' мА' : ' бар');
    paint();
  }
  // Наладка панели стенда под прибор
  const rig = [
    { icon: 'pt', kind: 'Давление', name: 'Давление', min: 0, max: 20, step: 0.1, on: 'Убрать сдвиг', off: 'Сдвиг нуля', value: () => s.p / 1e5 },
    { icon: 'fv', kind: 'Позиционер', name: 'Входной ток', min: 4, max: 20, step: 0.1, on: 'Снять клин', off: 'Заклинить', value: () => s.dcs },
    { icon: 'lt', kind: 'Уровень', name: 'Уровень продукта', min: 0, max: 2.95, step: 0.05, value: () => s.level },
  ];
  for (const [j, x] of Object.entries(plug)) rig[j] = { icon: x.icon, ...x.rig };
  // Вентильный блок Rosemount 306 под датчиком давления
  function valves() {
    $('blockRow').hidden = i !== 0;
    if (i) return;
    $('mf').value = s.mf;
    for (const [id, name] of [['iso', 'Входной'], ['bleed', 'Дренаж']]) {
      const on = s.turn ? s.turn.want(id) : s[id];
      $(id).hidden = !s.mf;
      $(id).innerHTML = name + '<small>' + (on ? 'открыт' : 'закрыт') + '</small>';
      $(id).setAttribute('aria-pressed', on);
    }
  }
  $('mf').onchange = (e) => {
    HartModel.fit(s, +e.target.value);
    seat();
    if (s.mf && scene && !scene.flat) toast('Вентили блока крутятся двойным касанием');
    log(s, s.mf ? 'Блок 306 · ' + s.mf + (s.mf > 1 ? ' вентиля' : ' вентиль') : 'Без вентильного блока');
    valves();
    paint();
  };
  // Ход вентилей: вращение ведёт ValveTurn (core/instruments/shell.js), среда переключается в свой момент хода.
  function seat() {
    const a = s;
    a.turn = ValveTurn(
      { iso: a.iso, bleed: a.bleed },
      {
        still: matchMedia('(prefers-reduced-motion:reduce)').matches,
        apply(id, open) {
          a[id] = open;
          if (a.iso && a.bleed) toast('Входной и дренаж открыты: среда уходит из трубы в сброс');
          else if (!a.iso && a.bleed) toast('Камера датчика сбрасывается');
        },
      },
    );
  }
  // Один обработчик для кнопки и двойного касания. На схеме 2D хода не видно, поэтому там без задержки.
  function twist(id) {
    if (i || !s.mf) return;
    s.turn.go(id);
    if (!scene || scene.flat) s.turn.settle();
    valves();
  }
  for (const id of ['iso', 'bleed']) $(id).onclick = () => twist(id);
  function choose(j) {
    i = j;
    s = S[i];
    valves();
    const g = rig[i];
    $('models').innerHTML = btn('devices', icon(g.icon, 22) + '<span><b>' + names[i] + '</b><small>' + s.tag + '</small></span><i>' + names.length + ' ' + plural(names.length) + '</i>' + icon('down', 18));
    $('models').firstChild.ariaLabel = 'Прибор: ' + names[i] + '. Открыть список';
    $('tag').innerHTML = s.tag + '<small>' + g.kind + '</small>';
    $('label').textContent = g.name;
    Object.assign($('slider'), { min: g.min, max: i === 2 ? +(LevelModel.depth(s) - 0.05).toFixed(2) : g.max, step: g.step });
    $('slider').ariaLabel = g.name;
    faultButton();
    for (const x of Object.values(plug)) x.leave?.();
    loop = app.solve();
    adjust(g.value());
    render();
  }
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'прибор' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'прибора' : 'приборов');
  // Все приборы одним списком: по виду измерения, с тегом и связью. Открывают кнопка над прибором, Menu и заголовок экрана поиска
  function devices() {
    const kinds = [...new Set(rig.map((g) => g.kind))];
    dialog(
      'Приборы',
      '<div class="devList">' +
        kinds
          .map(
            (kind) =>
              '<h4>' + kind + '</h4>' +
              rig
                .map((g, j) =>
                  g.kind !== kind ? '' : btn('pick' + j, icon(g.icon, 24) + '<span><b>' + names[j] + '</b><small>' + S[j].tag + (S[j].online ? ' · на связи' : ' · не подключён') + '</small></span>' + icon(j === i ? 'check' : 'next', 18), j === i ? 'on' : ''),
                )
                .join(''),
          )
          .join('') +
        '</div>',
    );
    $('dialog').querySelector('.on')?.focus();
  }
  function faultButton() {
    const on = plug[i] ? plug[i].faults().some((x) => x[2] && x[0] !== 'ok') : i === 2 ? s.fault !== 'ok' : s.fault;
    $('fault').className = 'push' + (on ? ' bad' : '');
    $('fault').innerHTML = icon('warn', 16) + (i >= 2 ? 'Отказы' : on ? rig[i].on : rig[i].off);
  }
  function layout(m) {
    mode = m;
    later = false;
    document.body.classList.remove('split', 'fold', 'big');
    document.body.classList.add(m);
    $('big').innerHTML = icon(m === 'big' ? 'small' : 'big', 17);
    $('big').title = m === 'big' ? 'Вернуться к стенду' : 'На весь экран';
    const t = m === 'fold' ? 'Развернуть' : 'Свернуть';
    $('fold').innerHTML = icon(m === 'fold' ? 'up' : 'down', 17) + '<span>' + t + '</span>';
    $('fold').title = $('fold').ariaLabel = t + ' Trex';
    $('fold').classList.remove('courseHint');
  }
  function dialog(title, t) {
    $('dialog').innerHTML =
      '<div class="title"><h3>' + title + '</h3>' + btn('close', icon('exit'), 'push') + '</div>' + t;
    $('dialog').showModal();
  }
  const docs = [
    'https://www.emerson.com/is/content/emerson/en/systems-and-software/ams/manuals-and-guides/documents/ams-trex-device-communicator-user-guide.pdf',
    'https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/dl-rmt-3051-pressure-transmitter-76002.pdf',
    'https://www.emerson.com/is/content/emerson/en/final-control/flow-controls/documents/instruction-manual-fieldvue-dvc6200-hw2-digital-valve-controller-en.pdf',
    'https://www.emerson.com/is/content/emerson/en/final-control/flow-controls/documents/im-supplement-fieldvue-dvc6200-digital-valve-controller-hart-field-device-specification-d103639x012.pdf',
  ];
  const paper = ['LevelTors ADL9, техническое описание, A9 Systems, 03.2026; описание типа № 100134-26, методика поверки МП-1250-2026', 'LevelMag AML9, техническое описание, A9 Systems, 03.2026; описание типа № 100133-26', 'Proline t-mass I 300 HART, РЭ BA01993D/53/RU/03.23-00, ПО 01.00.zz', 'Proline t-mass F 300 HART, РЭ BA01992D/06/EN/01.20: английские названия меню для Trex', 'AMS Trex, руководство пользователя, ред. 3 на русском, §3.4–3.16: надписи и «Онлайн режим»', 'AMS Trex, руководство пользователя, ред. 3, гл. 4 «Диагностика токовой петли»', 'Rosemount 5300, РЭ 00809-0107-4530, ред. ЕА, меню HART ревизии 3, гл. 6–7, прил. C', 'AMS Trex User Guide, ред. 8, §3.3, 3.8, 3.14, 3.15: Save Config, Send Config, Offline Config', 'Rosemount 3051 · 00809-0100-4007 ред. BG и 00809-0100-4001 ред. KB: диапазон, корень, уровни аварии, подстройки', 'ТЭКФЛЕКС, РЭ ГРВТ.407629.001, версия 11, §1.5.15, 2.3–2.5, прил. В', 'Rosemount 644, РЭ 00809-0200-4728, ред. SF: с. 14–54 и 74–108, деревья меню с. 119–124', 'Rosemount 644, лист 00813-0100-4728, ред. WH, и краткое руководство 00825-0200-4728, ред. LI, §6.3'];
  function help() {
    dialog(
      'Как работает стенд',
      `<p>Кнопка с названием прибора открывает список всех приборов. Он есть и в Menu → «Выбрать прибор». Вращайте модель пальцем, масштабируйте двумя. Кнопки под моделью включают разрез, рентген, разнесение и подписи. В меню Trex можно замедлить расчёт или поставить его на паузу.</p>
<p>Удерживайте строку меню для русской подсказки. Настройки приборов хранятся, пока открыта страница. На телефоне рядом с Trex виден только прибор. Ползунок, отказы, виды и камера открываются, когда Trex свёрнут в нижнюю строку: кнопка «Свернуть» или жест по его шапке вниз. Нажатие на строку возвращает экран. При выходе через Exit можно подключить виртуальные щупы заново.</p>
<h3>Rosemount 3051T</h3><p>При 5 bar нажмите на правую шкалу → Set Range Points → 20 → Send. Ток изменится с 12 до 8 мА. Для фиксации тока откройте Service Tools → Simulate → Loop Test. Для коррекции сдвига подайте 0 bar и выберите Configure → Guided Setup → Zero Trim.</p>
<p>Под датчик можно поставить вентильный блок Rosemount 306. Вентиль на модели закрывается и открывается двойным касанием или кнопкой. Закройте входной и откройте дренаж: камера сбросится до 0 bar при рабочем давлении в трубе, и можно делать Zero Trim. Перед возвратом закройте дренаж, затем откройте входной. Наружная форма блока по каталогу изготовителя, ход каналов внутри условный.</p>
<h3>Fisher DVC6200</h3><p>Откройте Menu → Задание «Клин на 32 %» или нажмите «Заклинить» в произвольном положении и измените ток. Проверьте Alerts и Pressure Variables. Для автокалибровки снимите клин. В Configure → Manual Setup → Mode and Protection выберите Out of Service. Затем Configure → Calibration → Travel Calibration → Auto Calibration. Верните In Service вручную.</p>
<h3>Rosemount 5300</h3><p>Стержневой зонд в резервуаре высотой 3 м. Ползунок меняет настоящий уровень. Echo Curve показывает отражения, порог и мёртвую зону. В «Отказах» есть потеря эха, помеха от патрубка, отключённый зонд, сдвиг дальности, неверная высота и погрешность тока. Амплитуды эха и время отклика учебные.</p>
<h3>Rosemount 644</h3><p>Два Pt100 в одной гильзе, диапазон 0–300 °C. Снимите крышку, поставьте щупы на «+» и «−» справа внизу, нажмите HART. Щуп берут касанием и касанием ставят на клемму, можно и перетащить. Включить или выключить датчик: Configure → Manual Setup → Sensor 2 → Sensor 2 Type, затем Send. Переключатель аварии H / L стоит на «таблетке» внизу слева.</p><p>Названия и порядок меню взяты из РЭ. Условно сделаны пункт Not Used для входа датчика, состав Configure Device, часть текстов внутри методов и место Reset/Restore. Единицы одни на весь прибор. В режиме «Датчики в калибраторе» время нагрева сжато.</p>
<h3>Proline t-mass I 300</h3><p>Тепловой расходомер на трубе DN150, воздух, шкала 0–4000 кг/ч. Прибор четырёхпроводный: 24 В приходят на клеммы 1 и 2, а щупы ставят на выход, клеммы 26 и 27. Снимите крышку, поставьте щупы, нажмите HART. У t-mass Trex открывает «Онлайн режим» — меню самого прибора: Operation, Setup, Diagnostics, Expert. Карандаш меняет параметр, OK делает строку жёлтой, «Отпр.» и «Отправить» пишут в прибор. Измерения: Diagnostics → Measured values. Моделирование: Diagnostics → Simulation. Удерживайте строку: появятся перевод, «Справка» и «Добав. в Избранное».</p>
<h3>Копирование настроек</h3><p>Menu → Save Config читает настройки прибора в файл на Trex, Send Config отправляет файл в прибор. Порядок: снять файл с исходного прибора, отключиться, в HART Offline → Offline Config → Edit Existing снять галочки со своего у нового прибора, перенести щупы на второй прибор и отправить. Кнопки «исходный» и «новый» на экране подключения переводят вас между приборами. Send Config принимает прибор той же модели с той же или более новой Dev Rev. Подстройки датчика и выхода файл не переносит. Перед отправкой контур переводят в ручной режим.</p>
<h3>ТЭКФЛЕКС</h3><p>Прибор отвечает по HART 7, но описания (DD) для коммуникатора в его РЭ нет. Поэтому Trex показывает общее меню: переменные, ток, тег. Save Config и Send Config недоступны. Настройки меняют с индикатора прибора или программой Конфигуратор ТЭКФЛЕКС на ПК, она же сохраняет их в файл. На стенде их выписывают на лист и повторяют на новом приборе. «+» и «−» у контактов 1 и 3 условные.</p>
<h3>LevelTors ADL9 и LevelMag AML9</h3><p>Уровнемеры выносной колонки, 4–20 мА с HART по двум проводам, клеммы «+», «−» и земля. Описания (DD) для Trex документы изготовителя не называют, поэтому меню общее: Device Setup → Process Variables, Diagnostics and Service, Basic Setup, Detailed Setup, Review. Строка с карандашом меняет параметр, OK делает её жёлтой, Send пишет в прибор. Save Config и Send Config недоступны. Порядок строк и пределы ввода условные. Вентили колонки, проверка грузами и клавиши AML9 — на отдельном стенде в разделе «Уровнемеры».</p>
<h3>Уроки</h3><p>Полоса шага стоит над прибором и Trex и ничего не закрывает. Кнопка «?» сворачивает пояснение. Trex можно развернуть на весь экран: полоса остаётся сверху, на телефоне боком — слева. Если шаг выполняют на приборе, стенд откроется сам, потом Trex снова развернётся.</p>
<h3>Токовая петля</h3><p>Menu → Диагностика токовой петли. Источник РСУ 24 В, 250 Ом, два участка кабеля по 20 Ом. Питание с клемм HART + pwr: 22,9 В без нагрузки, 16,4 В при 22,5 мА. Коммуникатор отказывает в питании, если на клеммах уже 8 В.</p>
<h3>Границы модели</h3><p>Учебная реконструкция части меню. Стенд не заменяет РЭ производителя. Команды не выходят за пределы страницы. Оригинальные DD, обмен пакетами HART и алгоритмы прошивки не исполняются. Геометрия и внутренние детали схематичны. Для работы на объекте используйте документацию конкретной ревизии.</p>
<p>Датчик. I = 4 + 16 × (PV − LRV)/(URV − LRV), мА. PV следует за давлением через фильтр первого порядка. На стенде насыщение 3,9–20,8 мА, вносимый сдвиг +0,25 bar. Снятие сдвига сохраняет внесённую коррекцию нуля.</p>
<p>Привод. m·x″ = A·p − k·x − c·x′ − F₀. Принятые параметры стенда — ход 38 мм, площадь 314 см², масса 18 кг, жёсткость 82 кН/м, преднатяг 1,6 кН, демпфирование 14,8 кН·с/м. Давление модели следует за выходом ПИ-регулятора с τ = 0,16 с, питание 3 bar. Модель учитывает упоры и блокировку штока. Автокалибровка определяет крайние положения, без калибровки внутренней обратной связи реле. Начальные условия тревоги — более 5 п. п. дольше 2 с. Зона возврата 1 п. п.</p>
<h3>Руководства Emerson</h3><ol>` +
        docs
          .map(
            (u, j) =>
              '<li><a target="_blank" rel="noopener" href="' +
              u +
              '">' +
              [
                'AMS Trex · §3.8, рис. 3-3',
                'Rosemount 3051 · 00809-0100-4774, только HART-меню прил. B, рис. B-1…B-5',
                'DVC6200 HW2 · D103605X012, §3–5 и прил. B',
                'DVC6200 · D103639X012, команды 15, 35, 48',
              ][j] +
              '</a></li>',
          )
          .join('') +
        paper.map((t) => '<li>' + t + '</li>').join('') +
        '</ol><p>Требуется интернет только для перехода к источникам. Графика — Three.js r170 и LabKit.</p>',
    );
  }
  const hints = {
    ...Object.assign({}, ...Object.values(plug).map((x) => x.hints || {})),
    ...level.hints,
    ...clone.hints,
    ...extra.hints,
    ...app.hints,
    dactrim: 'Подстройка токового выхода',
    lower: 'Нижняя точка подстройки сенсора',
    upper: 'Верхняя точка подстройки сенсора',
    faults: 'Внести неисправность в стенд',
    manual: 'Ручная настройка',
    range: 'Границы диапазона для 4 и 20 мА',
    analog: 'Аналоговый выход и пределы шкалы',
    pv: 'Переменные процесса',
    pressure: 'Давление, единицы и демпфирование',
    damp: 'Постоянная времени фильтра',
    mode: 'Режим работы и защита записи',
    toggleMode: 'Смена режима прибора',
    protect: 'Защита параметров от изменения',
    sim: 'Имитация токового выхода',
    loop: 'Подача фиксированного тока',
    cfg: 'Настройка',
    auto: 'Автоматический поиск упоров привода',
    stroke: 'Проверка хода по команде',
    diag: 'Диагностика клапана',
    travel: 'Калибровка хода',
    alerts: 'Состояние и тревоги',
    dev: 'Порог и выдержка отклонения хода',
    vars: 'Текущие переменные',
    id: 'Сведения о приборе',
    pr: 'Давление воздуха',
    guided: 'Пошаговая настройка',
    maint: 'Обслуживание',
    pc: 'Калибровка давления',
    cal: 'Калибровка',
    zero: 'Коррекция нуля датчика',
    record: 'История событий',
    tag: 'Обозначение прибора',
    units: 'Единицы давления',
    alertset: 'Настройка тревог',
    trend: 'График давления',
    comm: 'Сведения о связи',
    direction: 'Направление задания по току',
    rootconfig: 'Настройка',
    rootservice: 'Обслуживание и диагностика',
    rootoverview: 'Обзор',
    rootmenu: 'Меню коммуникатора',
    lessons: 'Пошаговые уроки',
    devices: 'Список всех приборов стенда',
  };
  function action(a) {
    let fail = (t) => {
      let e = document.querySelector('.err');
      if (e) e.textContent = t;
      else toast(t);
    };
    let number = (k) => {
      let t = $(k).value.trim().replace(',', '.');
      return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
    };
    let set = (k) => {
      s.stack = [k];
      render();
    };
    if (a === 'help') return help();
    if (a === 'close') return $('dialog').close();
    if (a === 'doreset') {
      $('dialog').close();
      clone.reset(i);
      S[i] = fresh(i);
      P[i] = TrexLoop.init();
      paused = slow = false;
      scene?.reset();
      return choose(i);
    }
    if (a === 'exercise') {
      if (s.cal) return toast('Остановите Auto Calibration');
      if (s.protected || !s.service) return toast('Нужны In Service и снятая защита');
      s.fault = true;
      s.x = L * 0.32;
      s.v = 0;
      s.rev = false;
      s.integ = 0;
      s.sp = 0.75;
      P[1] = TrexLoop.init();
      s.dcs = 16;
      s.I = 0.016;
      s.timer = 0;
      s.alert = false;
      s.pa = eq(s.x);
      s.stack = ['overview'];
      log(s, 'Задание · клин на 32 %');
      choose(1);
      return;
    }
    if (a === 'devices') return devices();
    if (/^pick\d/.test(a)) {
      const j = +a.slice(4);
      $('dialog').close();
      if (j !== i) {
        // Урок идёт на своём приборе: другой прибор выбирают уже без урока
        if (course.active) course.stop();
        choose(j);
      }
      return;
    }
    if (a === 'lessons') return course.open();
    if (a === 'leads') {
      s.look = s.look === 'leads' ? null : 'leads';
      if (mode === 'big') layout('split');
      return render(true);
    }
    if (clone.action(a, { number, fail })) return;
    if (a === 'cfsim') a = 'offline';
    if (app.action(a, number)) return void rewire();
    if (plug[i]?.touch?.(a)) return;
    if (plug[i] && s.online && plug[i].action(a, { number, fail, set })) return;
    if (plug[i]?.nav && ['id', 'alerts', 'rootservice', 'rootconfig'].includes(a)) return;
    if (a.startsWith('flt:')) {
      fault(a.slice(4));
      choose(i);
      return /^flt:cut\d/.test(a) || plug[i]?.dead?.() ? lost() : undefined;
    }
    if (a === 'back') {
      s.wiz = null;
      if (page() === 'dactrim' && s.dt) stopTrim();
      if (s.stack.length > 1) s.stack.pop();
      return lost() || render();
    }
    if (a.startsWith('root')) {
      if (s.dt) stopTrim();
      set(a.slice(4));
      return lost();
    }
    if (a === 'dt0' || a === 'dtend' || /^dt(c?\d+)$/.test(a)) return trimStep(a, number, fail);
    if (a === 'disconnect') {
      if (s.cal) return toast('Остановите Auto Calibration');
      if (s.fix != null) return toast('Завершите Loop Test');
      // Trex перестаёт и питать прибор (руководство, с. 66). Щупы остаются на клеммах
      if (P[i].on) TrexLoop.power(P[i], loop);
      drop();
      return render();
    }
    if (a === 'probe1' || a === 'probe2') {
      const c = a === 'probe1' ? 'red' : 'black';
      return clip(c, s.leads[c] ? null : c === 'red' ? 'plus' : 'minus');
    }
    // Прибор на запитанной петле с адресом 0 Trex находит сам, иначе спрашивает мастер подключения (с. 54–58)
    if (a === 'online') {
      const f = found();
      if (!s.wiz && f.ok && !(s.poll > 0)) return connect();
      if (plug[i]?.mute?.()) return toast(f.why);
      s.wiz = { q: 'power' };
      s.stack = ['connect', 'wiz'];
      return render();
    }
    if (a === 'offline') {
      s.online = true;
      s.look = null;
      return set('overview');
    }
    if (a.startsWith('wz:')) {
      const w = s.wiz || {},
        k = a.slice(3);
      if (k === 'back') return ((s.wiz = null), set('connect'));
      if (k === 'addr') {
        const v = number('wzAddr');
        if (!(v >= 0 && v <= 63 && v === Math.round(v))) return fail('Адрес 0–63');
        w.addr = v;
        return connect();
      }
      if (w.q === 'power') Object.assign(w, { power: k === 'yes', q: k === 'yes' ? 'kind' : 'lead' });
      else if (w.q === 'poll') {
        if (k === 'no') return connect();
        w.q = 'addr';
      } else Object.assign(w, { kind: k, q: 'poll' });
      return render();
    }
    if (a === 'pause') {
      paused = !paused;
      return render();
    }
    if (a === 'speed') {
      slow = !slow;
      return render();
    }
    if (/^upper\d/.test(a)) {
      $('urv').value = a.slice(5);
      return;
    }
    if (a === 'end') {
      if (s.dt) return trimStep('dtend');
      s.fix = null;
      log(s, 'End Test');
      return render();
    }
    if ((a.startsWith('ma') && /^ma\d/.test(a)) || a === 'other') {
      let x = a === 'other' ? number('ma') : +a.slice(2);
      // Датчику задают и ток аварии: так проверяют сигнализацию РСУ
      const [lo, hi] = i === 1 ? [4, 20] : [3.6, 23];
      if (!(x >= lo && x <= hi)) return fail('Введите ' + String(lo).replace('.', ',') + '–' + hi + ' мА');
      s.fix = x;
      log(s, 'Loop Test · ' + x + ' mA');
      return render();
    }
    if (a === 'lock') {
      if (s.cal) return toast('Идёт калибровка');
      s.protected = !s.protected;
      log(s, prot());
      return render();
    }
    if (a === 'abort') {
      s.cal = null;
      s.hold = clamp(pos(s));
      s.last = 'Aborted';
      log(s, s.last);
      return render();
    }
    if (
      [
        'send',
        'saveAlert',
        'saveD',
        'saveTag',
        'start',
        'toggleMode',
        'resume',
        'reverse',
        'direct',
        'trim',
        'lowTrim',
        'upTrim',
      ].includes(a) ||
      (i === 2 && level.isSave(a)) ||
      extra.isSave(a) ||
      (a.startsWith('unit') && a !== 'units') ||
      a.startsWith('go')
    ) {
      if (s.protected) return fail('Write Protected');
      if (s.cal) return fail('Идёт калибровка');
      let t = 'Изменения записаны';
      if (a === 'send') {
        let h = number('urv') * U[s.u],
          l = number('lrv') * U[s.u];
        if (!(h <= 2e6 && l >= 0 && h - l >= 9999.999))
          return fail('Проверьте границы и минимальный интервал.');
        s.l = l;
        s.h = h;
        t = P1(l) + ' … ' + P1(h) + ' ' + s.u;
      }
      if (a === 'saveD') {
        let d = number('d');
        if (!(d >= 0 && d <= 30)) return fail('Введите 0–30 с');
        s.d = d;
        t = 'Damping · ' + d + ' s';
      }
      if (a === 'saveAlert') {
        let x = number('threshold'),
          y = number('delay');
        if (!(x >= 0.1 && x <= 100 && y >= 0.1 && y <= 60)) return fail('Порог 0,1–100 %, время 0,1–60 с');
        let db = number('db');
        if (!(db >= 0 && db < x)) return fail('Зона возврата должна быть от 0 до значения меньше порога.');
        s.db = db;
        s.threshold = x;
        s.delay = y;
        s.timer = 0;
      }
      if (a === 'saveTag') {
        let tag = $('tagEdit').value.trim().toUpperCase();
        if (!/^[A-Z0-9_-]{1,8}$/.test(tag)) return fail('До 8 знаков A–Z, 0–9, _ или -');
        s.tag = tag;
        choose(i);
        t = tag;
      }
      if (a === 'trim') {
        if (HartModel.felt(s) !== 0 || s.fix !== null) return fail(s.mf ? 'Завершите Loop Test и сбросьте камеру: закройте входной, откройте дренаж' : 'Завершите Loop Test и подайте 0 bar');
        s.bias -= raw(s);
        t = 'Zero Trim · 0 bar';
      }
      const page2 = extra.isSave(a);
      if (page2 || (i === 2 && level.isSave(a))) {
        t = (page2 ? extra : level).save(a, number);
        if (t.err) return fail(t.err);
        log(s, t);
        toast(t);
        // После записи прибор пересчитывает эхо сразу, показание идёт через демпфирование
        if (i === 2) s.r = LevelModel.analyse(s);
        if (page2 || /^(rdc|ral|rlearn)/.test(a)) return render(true);
        s.stack.pop();
        return render();
      }
      if (a === 'lowTrim' || a === 'upTrim') {
        const ref = number('ref') * U[s.u];
        if (!(ref >= 0 && ref <= 2e6)) return fail('Введите давление эталона, 0–20 bar');
        if (Math.abs(ref - HartModel.felt(s)) > 2e4) return fail('Число не совпадает с поданным давлением');
        if (s.fix !== null) return fail('Завершите Loop Test');
        if (a === 'lowTrim') HartModel.lowerTrim(s, ref);
        else if (!HartModel.upperTrim(s, ref)) return fail('Верхняя точка должна быть выше нижней, поправка наклона до 10 %');
        t = (a === 'lowTrim' ? 'Lower' : 'Upper') + ' Sensor Trim · ' + P1(ref) + ' ' + s.u;
      }
      if (a.startsWith('unit')) s.u = a.slice(4);
      if (a === 'direct' || a === 'reverse') s.rev = a === 'reverse';
      if (a === 'toggleMode' || a === 'resume') {
        s.service = a === 'resume' || !s.service;
        s.hold = clamp(pos(s));
        s.integ = 0;
        t = modeStr();
        if (a === 'resume') s.stack = ['overview'];
      }
      if (a === 'start') {
        if (s.service || paused) return fail('Нужны Out of Service и работающий расчёт');
        s.cal = { n: 0, t: 0, total: 0, stable: 0 };
        s.integ = 0;
        t = 'Auto Calibration';
      }
      if (a.startsWith('go')) {
        if (!s.service) {
          s.hold = +a.slice(2) / 100;
          s.integ = 0;
        }
        return render();
      }
      log(s, t);
      toast(t);
      if (['send', 'saveD', 'trim', 'saveTag', 'saveAlert'].includes(a)) return set('overview');
      if (!['start', 'toggleMode', 'resume', 'lowTrim', 'upTrim'].includes(a)) s.stack.pop();
      return render();
    }
    if (pages[a]) {
      if (s.stack.includes(a)) s.stack = s.stack.slice(0, s.stack.indexOf(a) + 1);
      else s.stack.push(a);
      return render();
    }
  }
  // Нет питания — нет связи: экран прибора закрывается, приложение петли остаётся
  function lost() {
    if ((loop.powered && !plug[i]?.dead?.()) || !s.online || ['app', 'lhelp', 'faults'].includes(page())) return false;
    drop();
    render();
    toast('Связь потеряна: ' + (loop.powered ? 'прибор не отвечает' : 'у прибора нет питания'));
    return true;
  }
  function stopTrim() {
    s.dt = null;
    s.fix = null;
  }
  function trimStep(a, number, fail) {
    if (s.protected) return fail?.('Write Protected');
    if (a === 'dt0') {
      if (!loop.powered) return toast('Прибор без питания');
      s.dt = { n: 1 };
      s.fix = 4;
    } else if (a === 'dtend') {
      stopTrim();
      log(s, 'Analog Trim · выход возвращён к измерению');
    } else if (a.startsWith('dtc')) s.fix = +a.slice(3);
    else {
      const v = number('ref');
      if (a === 'dt1') {
        if (!(v >= 3 && v <= 5)) return fail('Введите показание эталона около 4 мА');
        s.dt = { n: 2, m4: v };
        s.fix = 20;
      } else {
        if (!HartModel.analogTrim(s, s.dt.m4, v)) return fail('Показание эталона должно быть около 20 мА');
        s.dt = { n: 3 };
        s.fix = 4;
        log(s, 'Analog Trim · ' + F(HartModel.amps(s, 4)) + ' / ' + F(HartModel.amps(s, 20)) + ' mA');
        toast('Подстройка записана');
      }
    }
    render();
  }
  const course = Course({
    id: 'trex',
    title: 'Уроки · AMS Trex',
    lessons: TrexLessons,
    fold: true,
    free: {
      t: 'Свободный режим', u: 'Без шагов и подсказок: прибор и Trex работают как на объекте',
      run: () => {
        if (mode === 'fold') layout('split');
        toast('Свободный режим: ' + short[i]);
      },
    },
    // Сначала сам Trex, за ним только выбранный прибор
    parts: () => [
      { t: 'AMS Trex', list: TrexLessons.filter((l) => l.on === undefined) },
      { t: names[i], u: s.tag, list: TrexLessons.filter((l) => l.on === i) },
    ],
    ctx: () => ({
      S, P, i, s, p: P[i], loop, page: page(), pages, digital: digital(), hooked: hooked(), HartModel, LevelModel, TempModel, FlowModel, A9Model, ConfigClone, clone, tek: plug[4],
      // Чистый стенд для урока
      fresh(j, f) {
        clone.reset(j);
        S[j] = fresh(j);
        P[j] = TrexLoop.init();
        paused = slow = false;
        layout(mode === 'fold' ? 'split' : mode);
        choose(j);
        for (const k of [f || []].flat()) fault(k);
        s.look = null;
        choose(j);
        return S[j];
      },
    }),
    onstart: () => {
      $('dialog').close();
      render();
    },
  });
  let held = false,
    touchTime,
    y0;
  document.onpointerdown = (e) => {
    held = false;
    let a = e.target.closest('button')?.dataset.a;
    const hint = a && ((s.online && plug[i]?.hint?.(a)) || hints[a]);
    if (hint)
      touchTime = setTimeout(() => {
        toast(hint);
        held = true;
        if (s.online && plug[i]?.hold?.(a)) render(true);
      }, 550);
  };
  document.onpointerup = document.onpointercancel = () => clearTimeout(touchTime);
  document.onclick = (e) => {
    if (e.target.closest('.coach,.courseList,.partView')) return;
    let a = e.target.closest('button')?.dataset.a;
    if (a && !held) action(a);
  };
  try {
    const skin = JSON.parse(localStorage.getItem('cis.skin') || '"navy"');
    if (skin) document.documentElement.dataset.skin = skin;
    const naming = () => {
      const meta = JSON.parse(localStorage.getItem('cis.catalog') || '{}').items?.trex || {};
      $('title').textContent = [meta.tag, meta.title || 'AMS Trex'].filter(Boolean).join(' · ');
    };
    addEventListener('cis:catalog', naming);
    naming();
  } catch {}
  for (let [id, name, k] of [
    ['reset', 'Сброс', 'reset'],
    ['learn', 'Справка', 'info'],
    ['lessons', 'Уроки', 'book'],
  ]) {
    $(id).innerHTML = icon(k, 22);
    $(id).title = $(id).ariaLabel = name;
  }
  $('lessons').dataset.a = 'lessons';
  $('fault').dataset.a = 'fault';
  $('learn').onclick = help;
  $('reset').onclick = () =>
    dialog(
      'Сбросить ' + names[i] + '?',
      '<p>Будут восстановлены исходные настройки этого стенда. Журнал прибора очистится.</p>' +
        act('Сбросить', 'doreset'),
    );
  $('sub').onclick = () => adjust(Q(+$('slider').value - rig[i].step));
  $('add').onclick = () => adjust(Q(+$('slider').value + rig[i].step));
  $('slider').oninput = (e) => adjust(+e.target.value);
  $('fault').onclick = () => {
    if (i >= 2) return action('faults');
    s.fault = !s.fault;
    log(s, (s.fault ? '＋ ' : '− ') + (i ? 'Клин штока' : 'Сдвиг +0,25 bar'));
    choose(i);
    if (s.fault) toast(i ? 'Шток заблокирован. Измените ток.' : 'Смещение +0,25 bar');
  };
  $('fold').onclick = () => layout(mode === 'fold' ? 'split' : 'fold');
  $('big').onclick = () => {
    if (mode !== 'big' && handsOn()) {
      later = !later;
      return toast(later ? 'Этот шаг выполняют на приборе. Trex развернётся после него' : 'Trex останется рядом с прибором');
    }
    layout(mode === 'big' ? 'split' : 'big');
  };
  let top = document.querySelector('.top');
  top.onclick = (e) => {
    // Кнопка к этому моменту уже перерисовала свой значок, поэтому смотрим путь события, а не closest
    if (mode === 'fold' && !e.composedPath().some((x) => x.tagName === 'BUTTON')) layout('split');
  };
  // «Показать» при свёрнутом Trex сначала разворачивает его, если нажимать надо там
  document.addEventListener(
    'click',
    (e) => {
      if (mode === 'fold' && e.target.closest('.coachGo') && course.lost) layout('split');
    },
    true,
  );
  top.ontouchstart = (e) => (y0 = e.touches[0].clientY);
  top.ontouchend = (e) => {
    let d = e.changedTouches[0].clientY - y0;
    if (Math.abs(d) > 32)
      layout(d > 0 ? (mode === 'big' ? 'split' : 'fold') : mode === 'fold' ? 'split' : 'big');
  };
  document.onkeydown = (e) => {
    if (e.key === 'Escape' && !$('dialog').open) {
      if (mode !== 'split') layout('split');
      else action('back');
    }
  };
  layout('split');
  let first = 0;
  try {
    // Переход со стенда уровнемера: по адресу или, в автономной сборке, по отметке
    const want = (location.hash || '').slice(1) || localStorage.getItem('cis.trex.open');
    if (want === '5300') first = 2;
    if (want === 'tmass' && plug[5]) first = 5;
    for (const [j, x] of Object.entries(plug)) if (['adl9', 'aml9'].includes(x.key) && want === x.key) first = +j;
    localStorage.removeItem('cis.trex.open');
  } catch {}
  choose(first);
  try {
    localStorage.setItem('cis.viewed.trex', '1');
  } catch {}
  function diagram() {
    const host = $('view'); // схема прибора; клеммник поверх неё рисует hookup.js
    $('tools').replaceChildren();
    let prev = '';
    return {
      flat: true,
      reset() {
        prev = '';
      },
      update(i, s) {
        if (typeof i !== 'number') return;
        let v = vals(),
          key = plug[i] ? i + plug[i].key + Object.values(v).join('|') : i === 2 ? [s.level, s.r?.status, loop.i.toFixed(2)].join('|') : i ? [v.mm, v.pa, v.sp].join('|') : v.p + v.out + s.mf + s.iso + s.bleed;
        if (key === prev) return;
        prev = key;
        if (plug[i]) {
          host.innerHTML = plug[i].scheme(s);
          return;
        }
        if (i === 2) {
          host.innerHTML = LevelScheme(s, F(loop.i) + ' мА');
          return;
        }
        const d = i ? s.x * 1000 : 0;
        host.innerHTML =
          '<svg width="100%" height="100%" viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg"><g stroke-width="2" stroke="var(--steel)" fill="var(--steel2)">' +
          (i
            ? `<path d="M92 159H268v28H92z"/><path d="M145 158l70 30v-30l-70 30z" fill="#80b8de"/><path d="M149 151V91h62v60M124 90v-8a56 69 0 0 1 112 0v8Z" fill="#134d44" stroke="#4ccf99"/><path d="M126 ${75 - d}H234L234 89H126Z" fill="#249cd3" stroke="none"/><path d="M180 18v4l-20 ${(51 - d) / 6} 40 ${(51 - d) / 6} -40 ${(51 - d) / 6} 40 ${(51 - d) / 6} -40 ${(51 - d) / 6} 20 ${(51 - d) / 6}" fill="none"/><path d="M180 ${75 - d}V${158 - d}m-11 0h22" stroke="#ffac46" stroke-width="6"/><path d="M127 ${75 - d}h106" stroke="#bce4ff" stroke-width="4"/><path d="M208 109h56v38h-56zM234 128h-54" fill="var(--panel)"/><path d="M248 109V81h-13" stroke="#58cbff"/>`
            : `<path d="M90 161H270v26H90zM171 161v-31h18v31Z"/>${s.mf ? `<path d="M162 136h36v21h-36zM162 147h-20M198 147h20"/><path d="M142 139v16" stroke="${s.iso ? '#2f8fe0' : '#8b979e'}" stroke-width="5"/><path d="M218 139v16" stroke="${s.bleed ? '#d8382e' : '#8b979e'}" stroke-width="5"/>` : ''}<rect x="162" y="106" width="36" height="27" rx="6"/><circle cx="180" cy="63" r="52" stroke="#399bed" stroke-width="7"/><rect x="138" y="42" width="84" height="42" rx="6" fill="#c6d9cd"/><path d="M235 64h21v52h-21" stroke="#4ccf99" fill="none"/>`) +
          '</g><g font-family="Arial" font-size="13" fill="var(--ink)" text-anchor="middle">' +
          (i
            ? `<text x="284" y="68">${v.pa}</text><text x="237" y="124">DVC</text><text x="237" y="141">${v.mm}</text>`
            : `${s.mf ? `<text x="90" y="144">Входной</text><text x="90" y="157" font-size="11">${s.iso ? 'открыт' : 'закрыт'}</text><text x="262" y="152">Дренаж ${s.bleed ? 'открыт' : 'закрыт'}</text>` : ''}<text x="180" y="68" fill="#132137" font-weight="bold">${v.p}</text><text x="281" y="133">${v.out}</text>`) +
          '<text x="308" y="23">Схема 2D</text></g></svg>';
      },
    };
  }
  // Сцены: 0 — 3051, 1 — DVC6200, 2 — 5300, дальше приборы-дополнения и клеммники крупным планом
  function builders() {
    const list = [LevelParts.build('5300')];
    for (const [j, x] of Object.entries(plug)) {
      while (list.length < j - 1) list.push(TerminalFace.build('3051'));
      list[j - 2] = x.build?.() || TerminalFace.build('5300');
    }
    for (const [j, x] of Object.entries(plug))
      if (x.cup && !x.face) cups[x.cup] = +j;
    for (const x of Object.values(plug))
      if (x.face) {
        list.push(x.face);
        cups[x.cup] = list.length + 1;
      }
    for (const [cup, key] of [['cup3', '3051'], ['cup4', 'dvc'], ['cup2', '5300'], ['cup5', 'tekflex'], ['cup6', 'a9']]) {
      list.push(TerminalFace.build(key));
      cups[cup] = list.length + 1;
    }
    return list;
  }
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) {
    scene = diagram();
    paint();
  } else
    try {
      scene = HartView(canvas, context, $('view'), $('tools'), () => paint(), { builders: builders(), onValve: twist });
      paint();
      $('view')
        .querySelector('canvas')
        .addEventListener('cis:glgone', () => {
          scene = diagram();
          paint();
        });
    } catch (e) {
      console.warn(e);
      scene = diagram();
      paint();
    }
  // Звук: core/sound.js, что звучит — trex() в core/sound-flow.js
  const snd = CISound.create(),
    hear = CISoundFlow.trex(HartModel.L);
  document.querySelector('.headTools').prepend(CISound.button());
  let last = performance.now(),
    drawn = 0;
  function frame(t) {
    let dt = Math.max(0, Math.min(0.5, (t - last) / 1000));
    last = t;
    s.turn?.step(dt);
    advance(dt);
    snd.set(hear(s, i, historyT), { quiet: paused || slow || document.hidden });
    // Сцена обновляется в каждом кадре, экран Trex — 30 раз в секунду.
    if (t - drawn > 30) {
      drawn = t;
      paint();
    } else show();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
