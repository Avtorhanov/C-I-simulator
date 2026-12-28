// Экраны Rosemount 5300 для Trex. Дерево — по РЭ 00809-0107-4530, HART-меню ревизии 3.
function TrexLevel(h) {
  const { btn, item, info, note, act, form, inpt, put, F, M } = h;
  const s = () => h.s();
  const state = {
    ok: ['No active alerts', '', 'success'],
    lost: ['No surface echo found', 'Прибор не нашёл отражение от поверхности. Откройте Echo Curve и сравните пик с порогом. По РЭ порог ставят примерно на 1/3 самого слабого эхосигнала.', 'warn'],
    probe: ['Probe missing', 'Зонд не обнаружен. Проверьте, правильно ли закреплён и подключён зонд.', 'warn'],
    boot: ['Device is starting', 'Прибор перезапускается и ищет поверхность. Выход стоит на токе аварии.', 'warn'],
    empty: ['Empty tank', 'Поверхность ниже конца зонда. Прибор показывает уровень по длине зонда.', ''],
    full: ['Full tank', 'Поверхность ближе расстояния Hold Off / UNZ.', ''],
  };
  const st = () => s().r?.status || 'ok';
  const bad = () => ['lost', 'probe', 'boot'].includes(st());
  function vals() {
    const a = s(),
      hit = a.r?.hit;
    return {
      level: bad() ? 'Invalid' : F(a.pv, 3) + ' m',
      dist: a.r?.d === undefined ? 'Invalid' : F(a.r.d, 3) + ' m',
      sig: hit ? F(hit.mv, 0) + ' mV' : '—',
      out: F(M.output(a)) + ' mA',
      percent: F(100 * M.pct(a), 1) + ' %',
      real: F(a.level, 3).replace('.', ',') + ' м',
      reald: F(M.depth(a) - a.level, 3).replace('.', ',') + ' м',
      status: h.status(),
      l: F(a.l, 2) + ' m',
      h: F(a.h, 2) + ' m',
    };
  }
  const span = () => F(s().l, 2) + ' … ' + F(s().h, 2) + ' m';
  const probe = (a) => ConfigClone.probes.find((x) => x[0] === a.ptype)[1];
  const thrText = () => (s().auto ? 'Auto · ' : 'User · ') + s().thr + ' mV';
  function body(k) {
    const a = s();
    switch (k) {
      case 'overview':
        return null; // общий вид с двумя шкалами
      case 'more':
      case 'vars':
        return put('Level', 'level') + put('Distance', 'dist') + put('Signal Strength', 'sig') + put('Analog Output', 'out') + put('Percent of Range', 'percent') + item('Device Information', 'id');
      case 'id':
        return (
          info('Manufacturer', 'Rosemount') + info('Model', '5300 · волноводный') + info('HART Tag', a.tag) + info('Probe Type', probe(a)) + info('Probe Length', F(a.L, 2) + ' m') +
          note('Учебный профиль. Меню воспроизведено по РЭ, оригинальный DD не загружен.') + item('Документация', 'help')
        );
      case 'config':
        return item('Basic Setup', 'rbasic') + item('Device Setup', 'rdev', a.tag) + item('Analog Output', 'rao', span()) + item('Echo Tuning', 'recho') + item('Echo Curve', 'rcurve') + item('Calibration', 'rcal');
      case 'rbasic':
        return info('Variable Mapping · PV', 'Level') + item('Probe', 'rprobe', F(a.L, 2) + ' m') + item('Geometry', 'rgeo', F(a.H, 3) + ' m') + item('Environment', 'renv', 'DC ' + M.ranges[a.dc][0]) + item('Analog Output', 'rao', span());
      case 'rdev':
        return item('HART Tag', 'tag', a.tag) + info('Length Unit', 'm') + item('Write Protection', 'protect', a.protected ? 'Protected' : 'Not Protected');
      case 'rprobe':
        return (
          item('Probe Type', 'rptype', probe(a)) +
          form(inpt('Probe Length', 'rL', F(a.L, 2), 'm') + inpt('Hold Off Distance / UNZ', 'rhold', F(a.hold, 2), 'm') + act('Send', 'rsaveProbe')) +
          note('Hold Off / UNZ отсекает помехи у верха резервуара. Прибор не ищет поверхность ближе этого расстояния, поэтому точка 20 мА должна лежать ниже.')
        );
      case 'rgeo':
        return (
          put('Level', 'level') + put('Замер вручную', 'real') +
          form(inpt('Tank Height', 'rH', F(a.H, 3), 'm') + act('Send', 'rsaveGeo')) +
          note('Tank Height — от верхней опорной точки (привалочная плоскость фланца) до нижней. Level = Tank Height − Distance.')
        );
      case 'renv':
        return (
          note('Диапазон диэлектрической проницаемости продукта. По нему прибор сам выбирает пороги.') +
          M.ranges.map(([t], j) => item('DC ' + t, 'rdc' + j, a.dc === j ? '✓' : '')).join('')
        );
      case 'rao':
        return (
          put('Analog Output', 'out') +
          form(inpt('Upper Range Value (20 mA)', 'ruv', F(a.h, 2), 'm') + inpt('Lower Range Value (4 mA)', 'rlv', F(a.l, 2), 'm') + inpt('Damping', 'rd', a.d, 's') + act('Send', 'rsaveAO')) +
          info('Alarm Mode', '') +
          '<div class="pickrow"><div class="row">' + [['hi', 'High'], ['lo', 'Low'], ['frz', 'Freeze']].map(([v, t]) => btn('ral' + v, t, a.alarm === v ? 'on' : '')).join('') + '</div></div>' +
          note('Точки 4 и 20 мА держат вне переходных зон. Насыщение 3,9 / 20,8 мА, авария 3,75 / 21,75 мА.') +
          item('Loop Test', 'loop', '')
        );
      case 'recho':
        return item('Echo Peaks', 'rpeaks') + item('Thresholds', 'rthr', thrText()) + item('Echo Curve', 'rcurve');
      case 'rpeaks':
        return (
          M.peaks(a).map((p) => info({ ref: 'Reference', false: 'Peak', surface: 'Peak', end: 'Probe End' }[p.k] + (a.r?.hit && p.k === a.r.hit.k ? ' · Surface' : ''), F(p.d, 2) + ' m · ' + F(p.mv, 0) + ' mV')).join('') +
          item('Echo Curve', 'rcurve')
        );
      case 'rthr':
        return (
          put('Signal Strength', 'sig') + info('Surface Threshold', thrText()) + (a.atc?.length ? info('ATC', 'поднят над помехой') : '') +
          form(act('Measure and Learn', 'rlearn') + inpt('Set Threshold', 'rt', a.thr, 'mV') + act('Send', 'rsaveThr')) +
          note('Правила РЭ: около 1/3 самого слабого эха, не ниже 700 мВ на дальности 0–6 м, запас 500 мВ до эха и до помех. Перед обучением уровень должен быть не ближе 0,5 м к фланцу.') +
          item('Echo Curve', 'rcurve')
        );
      case 'rcurve':
        return '<div class="echo" id="echo"></div>' + put('Distance', 'dist') + put('Signal Strength', 'sig') + item('Thresholds', 'rthr', thrText()) + item('Hold Off / UNZ', 'rprobe', F(a.hold, 2) + ' m');
      case 'rcal':
        return item('Analog Output Calibration', 'dactrim') + item('Calibration Distance', 'rcd', F(a.cd * 1000, 0) + ' mm') + item('Tank Height', 'rgeo', F(a.H, 3) + ' m');
      case 'rcd':
        return (
          put('Distance', 'dist') + put('Замер рулеткой', 'reald') +
          form(inpt('Calibration Distance', 'rcdIn', F(a.cd, 3), 'm') + act('Send', 'rsaveCd')) +
          note('Измерьте расстояние от верхней опорной точки до продукта. Поверхность спокойная, резервуар не заполняют и не опорожняют. Поправка прибавляется к Distance. После неё проверяют Tank Height.')
        );
      case 'service':
        return item('Active Alerts', 'alerts', '<span data-v="status"></span>') + item('Variables', 'vars') + item('Echo Curve', 'rcurve') + item('Maintenance', 'maint') + item('Simulate', 'sim');
      case 'maint':
        return item('Analog Output Calibration', 'dactrim') + item('Calibration Distance', 'rcd', F(a.cd * 1000, 0) + ' mm') + item('Write Protection', 'protect', a.protected ? 'Protected' : 'Not Protected');
      case 'guided':
        return item('Basic Setup', 'rbasic');
      case 'alerts': {
        const [t, u, cls] = state[st()];
        return note(t, cls) + (u ? note(u) : '') + put('Level', 'level') + put('Distance', 'dist') + put('Signal Strength', 'sig') + put('Analog Output', 'out') + item('Echo Curve', 'rcurve') + item('Журнал', 'record');
      }
    }
  }
  // Действия записи. Возвращают текст подтверждения или {err}
  function save(a, number) {
    const x = s(),
      ok = (v, lo, hi) => v >= lo && v <= hi;
    if (a === 'rsaveProbe') {
      const L = number('rL'), u = number('rhold');
      if (!ok(L, 0.4, 5)) return { err: 'Длина зонда 0,4–5 м' };
      if (!ok(u, 0, 2)) return { err: 'UNZ 0–2 м' };
      x.L = L;
      x.hold = u;
      return 'Probe · ' + L + ' m, UNZ ' + u + ' m';
    }
    if (a === 'rsaveGeo') {
      const v = number('rH');
      if (!ok(v, 1, 5)) return { err: 'Высота 1–5 м' };
      x.H = v;
      return 'Tank Height · ' + v + ' m';
    }
    if (a === 'rsaveAO') {
      const u = number('ruv'), l = number('rlv'), d = number('rd');
      if (!(ok(l, 0, 3) && ok(u, 0, 3) && u - l >= 0.1)) return { err: 'Диапазон внутри 0–3 м, интервал от 0,1 м' };
      if (!ok(d, 0, 60)) return { err: 'Damping 0–60 с' };
      Object.assign(x, { l, h: u, d });
      return 'Range · ' + span();
    }
    if (a === 'rsaveThr') {
      const v = number('rt');
      if (!ok(v, 100, 8000)) return { err: 'Порог 100–8000 мВ' };
      Object.assign(x, { thr: Math.round(v), auto: false });
      return 'Surface Threshold · ' + v + ' mV';
    }
    if (a === 'rsaveCd') {
      const v = number('rcdIn');
      if (!ok(v, -0.5, 0.5)) return { err: 'Поправка ±0,5 м' };
      x.cd = v;
      return 'Calibration Distance · ' + F(v * 1000, 0) + ' mm';
    }
    if (a === 'rlearn') {
      if (M.depth(x) - x.level < 0.5) return { err: 'Опустите уровень: до продукта нужно не менее 0,5 м' };
      M.learn(x);
      return 'Measure and Learn · ATC';
    }
    if (a.startsWith('rdc')) {
      M.setRange(x, +a.slice(3));
      return 'DC ' + M.ranges[x.dc][0] + ' · порог ' + x.thr + ' mV';
    }
    if (a.startsWith('ral')) {
      x.alarm = a.slice(3);
      return 'Alarm Mode · ' + { hi: 'High', lo: 'Low', frz: 'Freeze' }[x.alarm];
    }
  }
  const isSave = (a) => /^(rsave|rlearn|rdc\d|ral(hi|lo|frz))/.test(a);
  return {
    vals, body, save, isSave, bad, state: () => state[st()],
    pages: { rbasic: 'Basic Setup', rdev: 'Device Setup', rprobe: 'Probe', rgeo: 'Geometry', renv: 'Environment', rao: 'Analog Output', recho: 'Echo Tuning', rpeaks: 'Echo Peaks', rthr: 'Thresholds', rcurve: 'Echo Curve', rcal: 'Calibration', rcd: 'Calibration Distance' },
    hints: { rbasic: 'Базовая настройка', rdev: 'Обозначение и защита', rprobe: 'Зонд и верхняя мёртвая зона', rgeo: 'Высота резервуара', renv: 'Свойства продукта', rao: 'Диапазон 4–20 мА, демпфирование, авария', recho: 'Настройка обработки эхосигналов', rpeaks: 'Список эхосигналов', rthr: 'Пороги обнаружения', rcurve: 'Эхограмма', rcal: 'Калибровка', rcd: 'Калибровка дальности', rlearn: 'Измерить помехи и поднять порог над ними' },
  };
}
