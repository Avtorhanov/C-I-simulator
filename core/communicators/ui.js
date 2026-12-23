(() => {
  const { init, raw, pct, output, pos, clamp, log, L, eq, ps } = HartModel;
  const $ = (s) => document.getElementById(s),
    F = (x, n = 2) => Number(x).toFixed(n),
    Q = (x) => +F(x, 4),
    U = { bar: 1e5, kPa: 1000, MPa: 1e6 },
    names = ['Rosemount 3051', 'Fisher DVC6200'];
  const icons = {
    wave: 'M2 12h5l3-9 4 18 3-9h5',
    pt: 'M12 16a7 7 0 1 1 .01 0M9 16v3h6v-3m-3 3v3M9 7h6v4H9Z',
    fv: 'M3 13v9l18-9v9zM12 17V8M5 8a7 6 0 0 1 14 0Z',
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
    $('toast').textContent = t;
    clearTimeout(toastTime);
    toastTime = setTimeout(() => ($('toast').textContent = ''), 1900);
  }
  let S = [init(0), init(1)],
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
    connect: 'Connect',
    tag: 'HART Tag',
    direction: 'Input Characterization',
    comm: 'Communication',
    guided: 'Guided Setup',
    trend: 'Trends',
    protect: 'Write Protection',
  };
  let page = () => s.stack.at(-1);
  function advance(dt) {
    if (paused) return;
    dt *= slow ? 0.25 : 1;
    historyT += dt;
    for (const a of S) {
      const calibrating = !!a.cal,
        alarm = a.alert;
      HartModel.advance(a, dt);
      if (a === s && calibrating && !a.cal) {
        render();
        toast(a.last === 'Success' ? 'Калибровка завершена' : 'Не достигнуты упоры');
      } else if (a === s && alarm !== a.alert && ['alerts', 'record'].includes(page())) render();
    }
    for (let a of S) {
      a.hist ??= [];
      if (historyT - (a.time || 0) >= 0.1) {
        a.hist.push(a.i ? pos(a) * 100 : a.pv / 1e5);
        if (a.hist.length > 120) a.hist.shift();
        a.time = historyT;
      }
    }
  }
  function status() {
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
  const P = (v) => F(v / U[s.u], s.u === 'MPa' ? 3 : 2),
    pv = () => P(s.pv) + ' ' + s.u;
  function vals() {
    return i
      ? {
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
          status: status(),
          p: pv(),
          out: F(output(s)) + ' mA',
          percent: F(100 * pct(s), 1) + ' %',
          l: P(s.l) + ' ' + s.u,
          h: P(s.h) + ' ' + s.u,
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
        b.className = t === 'Good' ? '' : s.alert || t === 'Range' ? 'bad' : 'notice';
        $('statIcon').innerHTML = icon(t === 'Good' ? 'check' : s.alert || t === 'Range' ? 'warn' : 'link');
      }
    }
    if (i) {
      needle(1, s.sp * 100, 0, 100, 1);
      needle(2, pos(s) * 100, 0, 100, 1);
    } else {
      needle(1, s.pv / U[s.u], s.l / U[s.u], s.h / U[s.u], s.u === 'MPa' ? 3 : 2);
      needle(2, output(s), 4, 20, 2);
    }
    const r = i ? F(pos(s) * 100, 1) : F(output(s)),
      u = i ? '%' : 'мА',
      msg = (i ? 'Ход клапана' : 'Ток петли') + '<b>' + r + ' <i>' + u + '</i></b>';
    if ($('readout').dataset.key !== r + u) {
      $('readout').dataset.key = r + u;
      $('readout').innerHTML = msg;
    }
    let mini = s.online ? s.tag + ' · ' + r + ' ' + u : 'Offline';
    if ($('mini').textContent !== mini) $('mini').textContent = mini;
    let bell = $('bar').querySelector('[data-a=alerts]');
    if (bell) bell.classList.toggle('bad', !!s.alert || status() === 'Range');
    if ($('progress')) $('progress').style.width = 100 * clamp(pos(s)) + '%';
    if ($('plot'))
      $('plot').setAttribute(
        'points',
        (s.hist || []).map((x, j) => [j * 3, 128 - clamp(x / (i ? 100 : 20)) * 120].join(',')).join(' '),
      );
    scene?.update(i, s);
  }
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
  function body(k) {
    switch (k) {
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
          (i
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
          (i ? item('Задание «Клин на 32 %»', 'exercise') : '') +
          item('Device Information', 'id', s.tag) +
          item('Disconnect', 'disconnect') +
          item('Поменять прибор', 'switch', names[1 - i]) +
          item('Журнал стенда', 'record') +
          item('Режим стенда', 'speed', slow ? '× 0.25' : '× 1') +
          item(paused ? 'Продолжить расчёт' : 'Пауза', 'pause') +
          item('Справка и источники', 'help')
        );
      case 'connect':
        return (
          note(
            'Виртуальная петля уже запитана. Нажмите на обе клеммы COMM, затем Connect. Это учебная схема.',
          ) +
          '<div class="form"><div class="row">' +
          [1, 2]
            .map((x, j) =>
              btn(
                'probe' + x,
                (j ? '−' : '＋') + ' COMM ' + (s.probes & x ? '✓' : '○'),
                s.probes & x ? 'on' : '',
              ),
            )
            .join('') +
          '</div>' +
          act('Connect · HART', 'online') +
          btn('offline', 'HART Offline → Simulate') +
          '</div>'
        );
      case 'config':
        return (
          item('Guided Setup', 'guided') +
          item('Manual Setup', 'manual') +
          (i ? item('Alert Setup', 'alertset') + item('Calibration', 'cal') : '')
        );
      case 'guided':
        return i
          ? item('Auto Calibration', 'auto')
          : item('Basic Setup', 'range') + item('Zero Trim', 'zero');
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
          info('AO Transfer Function', 'Linear')
        );
      case 'units':
        return Object.keys(U)
          .map((u) => item(u, 'unit' + u, s.u === u ? '✓' : ''))
          .join('');
      case 'damp':
        return form(inpt('Damping', 'd', s.d, '(0–30 s)') + act('Send', 'saveD'));
      case 'analog':
        return (
          item('Set Range Points', 'range', P(s.l) + ' … ' + P(s.h) + ' ' + s.u) +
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
          put('Pressure', 'p') +
          '<svg viewBox="0 0 360 140" style="background:#102641;width:100%"><path d="M0 8H360M0 68H360M0 128H360" stroke="#49627a"/><polyline id="plot" stroke="#54ddff" fill="none" stroke-width="2"/></svg>' +
          note('Шкала 0–20 bar. История до 12 секунд расчёта.')
        );
      case 'maint':
        return item('Pressure Calibration', 'pc') + item('Security', 'protect', prot());
      case 'pc':
        return item('Zero Trim', 'zero') + put('Pressure', 'p');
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
          put('Pressure', 'p') +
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
  function render() {
    let k = page(),
      main = s.stack.length === 1;
    $('link').textContent = s.online ? '● HART 7' : 'Offline';
    $('bar').innerHTML =
      btn(main ? 'disconnect' : 'back', icon(main ? 'exit' : 'back') + (main ? 'Exit' : 'Back')) +
      btn(
        s.online ? 'id' : 'switch',
        '<small>' + names[i] + ' · ' + s.tag + '</small><strong>' + pages[k] + '</strong>',
        'title',
      ) +
      (s.online ? btn('alerts', icon('bell') + 'Alerts') : '');
    $('nav').innerHTML = ['menu', 'overview', 'service', 'config']
      .map((n) => btn('root' + n, icon(n, 24) + pages[n], s.stack[0] === n ? 'active' : ''))
      .join('');
    $('nav').style.display = s.online ? '' : 'none';
    let prefix = paused ? '<div class="hold">Пауза ' + btn('pause', 'Продолжить') + '</div>' : '';
    if (s.online && k !== 'loop' && s.fix != null)
      prefix += '<div class="hold">Loop Test · ' + live('out') + btn('end', 'End Test') + '</div>';
    if (s.online && s.cal && k !== 'auto')
      prefix += '<div class="hold">' + live('phase') + btn('auto', 'AutoCal') + '</div>';
    $('content').innerHTML = prefix + body(k);
    $('content').scrollTop = 0;
    paint();
  }
  function adjust(v) {
    const slider = $('slider');
    slider.value = v;
    v = +slider.value;
    if (i) s.I = v / 1000;
    else s.p = v * 1e5;
    $('val').textContent = F(v) + (i ? ' мА' : ' бар');
    $('presets')
      .querySelectorAll('button')
      .forEach((b) => b.classList.toggle('on', +b.textContent === v));
    paint();
  }
  function choose(j) {
    i = j;
    s = S[i];
    $('models').innerHTML = names
      .map((n, l) => btn('pick' + l, icon(l ? 'fv' : 'pt', 24) + n, i === l ? 'on' : ''))
      .join('');
    $('tag').innerHTML = s.tag + '<small>' + (i ? 'Позиционер' : 'Давление') + '</small>';
    $('label').textContent = i ? 'Входной ток' : 'Давление';
    Object.assign($('slider'), { min: i ? 4 : 0, max: 20, step: 0.1 });
    $('slider').ariaLabel = $('label').textContent;
    $('presets').innerHTML = (i ? [4, 8, 12, 16, 20] : [0, 5, 10, 15, 20])
      .map((v) => btn('set' + v, v))
      .join('');
    $('fault').className = 'push' + (s.fault ? ' bad' : '');
    $('fault').innerHTML =
      icon('warn', 16) + (s.fault ? (i ? 'Снять клин' : 'Убрать сдвиг') : i ? 'Заклинить' : 'Сдвиг нуля');
    adjust(i ? s.I * 1000 : s.p / 1e5);
    render();
  }
  function layout(m) {
    mode = m;
    document.body.className = m;
    $('big').innerHTML = icon(m === 'big' ? 'small' : 'big', 17);
    $('big').title = m === 'big' ? 'Вернуться к стенду' : 'На весь экран';
    $('fold').innerHTML = icon(m === 'fold' ? 'up' : 'down', 17);
    $('fold').title = m === 'fold' ? 'Развернуть' : 'Свернуть';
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
  function help() {
    dialog(
      'Как работает стенд',
      `<p>Вкладки сверху меняют прибор. Вращайте модель пальцем, масштабируйте двумя. Кнопки справа включают разрез, разнесение, прозрачность, подписи и исходный ракурс. В меню Trex можно замедлить расчёт или поставить его на паузу.</p>
<p>Удерживайте строку меню для русской подсказки. Оба стенда работают в пределах открытой страницы. Сверните коммуникатор стрелкой или потяните его шапку вниз. При выходе через Exit можно подключить виртуальные щупы заново.</p>
<h3>Rosemount 3051T</h3><p>При 5 bar нажмите на правую шкалу → Set Range Points → 20 → Send. Ток изменится с 12 до 8 мА. Для фиксации тока откройте Service Tools → Simulate → Loop Test. Для коррекции сдвига подайте 0 bar и выберите Configure → Guided Setup → Zero Trim.</p>
<h3>Fisher DVC6200</h3><p>Откройте Menu → Задание «Клин на 32 %» или нажмите «Заклинить» в произвольном положении и измените ток. Проверьте Alerts и Pressure Variables. Для автокалибровки снимите клин. В Configure → Manual Setup → Mode and Protection выберите Out of Service. Затем Configure → Calibration → Travel Calibration → Auto Calibration. Верните In Service вручную.</p>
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
        '</ol><p>Требуется интернет только для перехода к источникам. Графика — Three.js r170 и LabKit.</p>',
    );
  }
  const hints = {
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
      S[i] = init(i);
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
      s.I = 0.016;
      s.timer = 0;
      s.alert = false;
      s.pa = eq(s.x);
      s.stack = ['overview'];
      log(s, 'Задание · клин на 32 %');
      choose(1);
      return;
    }
    if (a === 'switch' || a.startsWith('pick')) {
      let j = a === 'switch' ? 1 - i : +a.slice(4);
      if (j !== i) choose(j);
      return;
    }
    if (a === 'back') {
      if (s.stack.length > 1) s.stack.pop();
      return render();
    }
    if (a.startsWith('root')) return set(a.slice(4));
    if (a === 'disconnect') {
      if (s.cal) return toast('Остановите Auto Calibration');
      if (s.fix != null) return toast('Завершите Loop Test');
      s.online = false;
      s.probes = 0;
      return set('connect');
    }
    if (a.startsWith('probe')) {
      s.probes ^= +a.slice(5);
      return render();
    }
    if (['offline', 'online'].includes(a)) {
      if (a === 'online' && s.probes !== 3) return toast('Выберите обе клеммы COMM');
      s.online = true;
      return set('overview');
    }
    if (a === 'pause') {
      paused = !paused;
      return render();
    }
    if (a === 'speed') {
      slow = !slow;
      return render();
    }
    if (a.startsWith('set')) return adjust(+a.slice(3));
    if (a.startsWith('upper')) {
      $('urv').value = a.slice(5);
      return;
    }
    if (a === 'end') {
      s.fix = null;
      log(s, 'End Test');
      return render();
    }
    if ((a.startsWith('ma') && /^ma\d/.test(a)) || a === 'other') {
      let x = a === 'other' ? number('ma') : +a.slice(2);
      if (!(x >= 4 && x <= 20)) return fail('Введите 4–20 мА');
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
      ].includes(a) ||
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
        t = P(l) + ' … ' + P(h) + ' ' + s.u;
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
        if (s.p !== 0 || s.fix !== null) return fail('Завершите Loop Test и подайте 0 bar');
        s.bias -= raw(s);
        t = 'Zero Trim · 0 bar';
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
      if (!['start', 'toggleMode', 'resume'].includes(a)) s.stack.pop();
      return render();
    }
    if (pages[a]) {
      if (s.stack.includes(a)) s.stack = s.stack.slice(0, s.stack.indexOf(a) + 1);
      else s.stack.push(a);
      return render();
    }
  }
  let held = false,
    touchTime,
    y0;
  document.onpointerdown = (e) => {
    held = false;
    let a = e.target.closest('button')?.dataset.a;
    if (hints[a])
      touchTime = setTimeout(() => {
        toast(hints[a]);
        held = true;
      }, 550);
  };
  document.onpointerup = document.onpointercancel = () => clearTimeout(touchTime);
  document.onclick = (e) => {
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
    ['learn', 'Справка', 'help'],
  ]) {
    $(id).innerHTML = icon(k, 22);
    $(id).title = $(id).ariaLabel = name;
  }
  $('learn').onclick = help;
  $('reset').onclick = () =>
    dialog(
      'Сбросить ' + names[i] + '?',
      '<p>Будут восстановлены исходные настройки этого стенда. Журнал прибора очистится.</p>' +
        act('Сбросить', 'doreset'),
    );
  $('sub').onclick = () => adjust(Q(+$('slider').value - 0.1));
  $('add').onclick = () => adjust(Q(+$('slider').value + 0.1));
  $('slider').oninput = (e) => adjust(+e.target.value);
  $('fault').onclick = () => {
    s.fault = !s.fault;
    log(s, (s.fault ? '＋ ' : '− ') + (i ? 'Клин штока' : 'Сдвиг +0,25 bar'));
    choose(i);
    if (s.fault) toast(i ? 'Шток заблокирован. Измените ток.' : 'Смещение +0,25 bar');
  };
  $('fold').onclick = () => layout(mode === 'fold' ? 'split' : 'fold');
  $('big').onclick = () => layout(mode === 'big' ? 'split' : 'big');
  let top = document.querySelector('.top');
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
  choose(0);
  try {
    localStorage.setItem('cis.viewed.trex', '1');
  } catch {}
  function diagram() {
    const host = $('view');
    $('tools').replaceChildren();
    let prev = '';
    return {
      reset() {
        prev = '';
      },
      update(i, s) {
        let v = vals(),
          key = i ? [v.mm, v.pa, v.sp].join('|') : v.p + v.out;
        if (key === prev) return;
        prev = key;
        const d = i ? s.x * 1000 : 0;
        host.innerHTML =
          '<svg width="100%" height="100%" viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg"><g stroke-width="2" stroke="var(--steel)" fill="var(--steel2)">' +
          (i
            ? `<path d="M92 159H268v28H92z"/><path d="M145 158l70 30v-30l-70 30z" fill="#80b8de"/><path d="M149 151V91h62v60M124 90v-8a56 69 0 0 1 112 0v8Z" fill="#134d44" stroke="#4ccf99"/><path d="M126 ${75 - d}H234L234 89H126Z" fill="#249cd3" stroke="none"/><path d="M180 18v4l-20 ${(51 - d) / 6} 40 ${(51 - d) / 6} -40 ${(51 - d) / 6} 40 ${(51 - d) / 6} -40 ${(51 - d) / 6} 20 ${(51 - d) / 6}" fill="none"/><path d="M180 ${75 - d}V${158 - d}m-11 0h22" stroke="#ffac46" stroke-width="6"/><path d="M127 ${75 - d}h106" stroke="#bce4ff" stroke-width="4"/><path d="M208 109h56v38h-56zM234 128h-54" fill="var(--panel)"/><path d="M248 109V81h-13" stroke="#58cbff"/>`
            : `<path d="M90 161H270v26H90zM171 161v-31h18v31Z"/><rect x="162" y="106" width="36" height="27" rx="6"/><circle cx="180" cy="63" r="52" stroke="#399bed" stroke-width="7"/><rect x="138" y="42" width="84" height="42" rx="6" fill="#c6d9cd"/><path d="M235 64h21v52h-21" stroke="#4ccf99" fill="none"/>`) +
          '</g><g font-family="Arial" font-size="13" fill="var(--ink)" text-anchor="middle">' +
          (i
            ? `<text x="284" y="68">${v.pa}</text><text x="237" y="124">DVC</text><text x="237" y="141">${v.mm}</text>`
            : `<text x="180" y="68" fill="#132137" font-weight="bold">${v.p}</text><text x="281" y="133">${v.out}</text>`) +
          '<text x="308" y="23">Схема 2D</text></g></svg>';
      },
    };
  }
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
  if (!context) {
    scene = diagram();
    paint();
  } else
    try {
      scene = HartView(canvas, context, $('view'), $('tools'), icon, () => paint());
      paint();
      $('view')
        .querySelector('canvas')
        .addEventListener('webglcontextlost', () => {
          scene = diagram();
          paint();
        });
    } catch (e) {
      console.warn(e);
      scene = diagram();
      paint();
    }
  let last = performance.now();
  function frame(t) {
    let dt = Math.max(0, Math.min(0.5, (t - last) / 1000));
    if (dt > 0.025) {
      last = t;
      advance(dt);
      paint();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
