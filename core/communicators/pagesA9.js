/*
Уровнемеры LevelTors ADL9 и LevelMag AML9 на стенде AMS Trex. Приборы-дополнения для таблицы plug в ui.js.
В ТО A9 Systems (03.2026) у обоих выход «4–20 мА + HART», клеммы «+», «−» и земля, питание 24 В DC по двум проводам. Описания (DD) для
коммуникатора документы не называют. Методика поверки ADL9 (МП-1250-2026) читает показания коммуникатором 375 по HART.
Поэтому Trex видит прибор по общему описанию: состав меню — руководство Trex, §3.14.2 «Device Setup options», запрет Save Config и Send Config — §3.3,
правка «жёлтая строка → Send» — §3.14. Слова состояния — стандартные признаки HART.
Условно: порядок строк внутри меню, пределы ввода, версия HART (в документах её нет, поэтому не показана).
*/
function TrexA9(h, kind) {
  const { btn, item, info, note, act, form, live, put, inpt, icon, F } = h,
    M = A9Model,
    aml = kind === 'aml9',
    K = M.kinds[kind];
  const s = () => h.s();
  const units = { mm: [1, 0], cm: [10, 1], m: [1000, 3] };
  // Число в выбранной единице прибора
  const len = (v, a = s()) => F(v / units[a.unit][0], units[a.unit][1]).replace('-', '−') + ' ' + a.unit,
    back = (v, a = s()) => +(v * units[a.unit][0]).toFixed(3);
  const init = () => Object.assign(M.init(kind), { unit: 'mm', hist: [], pend: {}, edit: null, no: '', test: '' });
  const status = (a = s()) => (a.lost ? 'Failure' : a.fix !== null ? 'Fixed' : M.pct(a) > 1.0005 || M.pct(a) < -0.0005 ? 'Range' : 'Good');

  // Параметры, которые можно править. t — строка меню, v — что в приборе, set — запись
  const P = {
    tag: { t: 'Tag', v: (a) => a.tag, set: (a, v) => (a.tag = v), ok: (v) => (/^[A-Z0-9_-]{1,8}$/.test(v) ? '' : 'До 8 знаков A–Z, 0–9, _ или -') },
    unit: { t: 'Unit', v: (a) => a.unit, set: (a, v) => (a.unit = v), o: Object.keys(units) },
    damp: { t: 'Damping', n: 's', v: (a) => a.d, set: (a, v) => (a.d = v), ok: (v) => (v >= 0 && v <= 99 ? '' : 'Введите 0–99 с') },
    lrv: { t: 'Lower Range Value', len: true, v: (a) => a.l, set: (a, v) => (a.l = v), ok: (v) => (v >= 0 && v <= a9max ? '' : 'Введите 0–' + len(a9max)) },
    urv: { t: 'Upper Range Value', len: true, v: (a) => a.u, set: (a, v) => (a.u = v), ok: (v) => (v >= 0 && v <= a9max ? '' : 'Введите 0–' + len(a9max)) },
  };
  const a9max = K.L;
  const shape = (k, v, a = s()) => (P[k].len ? len(v, a) : P[k].n ? v + ' ' + P[k].n : v);
  const cur = (k) => (k in s().pend ? s().pend[k] : P[k].v(s()));
  const edit = (k) => btn('e:' + k, P[k].t + '<em>' + shape(k, cur(k)) + '</em>' + icon('pen', 15), 'list' + (k in s().pend ? ' edited' : ''));
  // Прибор проверяет запись целиком: границы диапазона приходят вместе
  function send(a) {
    if (a.protected) return 'Write Protected: включена защита от записи';
    const l = a.pend.lrv ?? a.l, u = a.pend.urv ?? a.u;
    if (u - l < 100) return 'Верхняя граница должна быть выше нижней хотя бы на 100 мм.';
    for (const [k, v] of Object.entries(a.pend)) P[k].set(a, v);
    return '';
  }

  // Признаки состояния HART: что прибор сообщает вместе с каждым ответом
  function flags(a) {
    const x = 4 + 16 * M.pct(a), list = [];
    if (a.lost) list.push(['Device malfunction', 'Преобразователь не видит магнит поплавка, ток ' + F(M.LOST, 1) + ' мА']);
    if (a.fix !== null) list.push(['Loop current fixed', 'Ток задан вручную и не следует за уровнем']);
    if (!a.lost && a.fix === null && (x > M.SAT[1] || x < M.SAT[0])) list.push(['Loop current saturated', 'Ток упёрся в предел'], ['Primary variable out of limits', 'Уровень вне диапазона']);
    return list;
  }
  const state = (a) => flags(a).map(([t, u]) => note('<b>' + t + '</b><br>' + u, 'warn')).join('') || note('No status flags. Прибор отказов не сообщает.', 'success');
  const vars = () => put('Primary Variable', 'pv') + put('Analog Output', 'out') + put('Percent of Range', 'percent');
  const range = () => put('Lower Range Value', 'l') + put('Upper Range Value', 'h');

  function body(k) {
    const a = s();
    switch (k) {
      case 'overview':
        return note('Общее описание (generic DD): у Trex нет файла для этого прибора. Команды общие для всех приборов HART.', 'warn') + item('Device Setup', 'gset') + vars() + range();
      case 'config':
      case 'gset':
        return item('Process Variables', 'vars') + item('Diagnostics and Service', 'gdiag') + item('Basic Setup', 'gbasic') + item('Detailed Setup', 'gdetail') + item('Review', 'greview');
      case 'service':
      case 'gdiag':
        return item('Test Device', 'gtest') + item('Loop Test', 'loop') + item('Calibration', 'gcal') + (k === 'service' ? item('Trends', 'trend') : '');
      case 'vars':
      case 'more':
        return vars() + range() + put('Замер на ёмкости', 'real');
      case 'gtest':
        return item('Status', 'alerts', live('status')) + form(act('Self Test', 'gself')) + (a.test ? note(a.test, a.lost ? 'warn' : 'success') : '') + note('Trex читает признаки состояния. Самопроверка электроники не видит ни буёк, ни поплавок, ни закрытый вентиль.');
      case 'gcal':
        return item('Sensor Trim', 'gtrim') + item('D/A Trim', 'dactrim') + note('Sensor Trim исправляет уровень (PV), D/A Trim — только ток. Сначала определите, что из них неверно.');
      case 'gtrim':
        return put('Primary Variable', 'pv') + put('Замер на ёмкости', 'real') + item('Lower Sensor Trim', 'glow') + item('Upper Sensor Trim', 'gup') + note('Нижнюю точку делают первой: она сдвигает характеристику. Верхняя меняет наклон.');
      case 'glow':
      case 'gup':
        return put('Primary Variable', 'pv') + put('Замер на ёмкости', 'real') + form(inpt('Точный уровень по замеру', 'ref', '', a.unit) + act('Send', k === 'glow' ? 'gtl' : 'gtu')) + note((k === 'glow' ? 'Уровень держат у нижней границы.' : 'Уровень держат у верхней границы.') + ' Оба вентиля колонки открыты, показание установилось.');
      case 'gbasic':
        return edit('tag') + edit('unit') + edit('damp') + item('Range Values', 'grange');
      case 'grange':
        return edit('lrv') + edit('urv') + put('Primary Variable', 'pv') + note('Диапазон связывает уровень с током: LRV — 4 мА, URV — 20 мА. Ноль — ось нижнего патрубка.');
      case 'gdetail':
        return edit('lrv') + edit('urv') + edit('damp') + edit('unit') + edit('tag') + item('Loop Test', 'loop') + item('Sensor Trim', 'gtrim') + item('D/A Trim', 'dactrim') + item('Device Information', 'id');
      case 'greview':
        return info('Tag', a.tag) + info('Unit', a.unit) + range() + info('Damping', a.d + ' s') + vars() + info('Write Protect', a.protected ? 'Yes' : 'No');
      case 'id':
        return info('Manufacturer', 'не определён') + info('Model', K.name) + info('HART Tag', a.tag) + info('Описание', 'Generic') + note('Save Config и Send Config по общему описанию недоступны. Настройки записывают на лист: экран Review.') + item('Документация', 'help');
      case 'comm':
        return info('Protocol', 'HART') + info('Communication', 'Polled') + info('Polling Address', '0') + item('Disconnect', 'disconnect');
      case 'alerts':
        return state(a) + vars() + item('Журнал', 'record');
      case 'loop':
        return (a.fix !== null ? '<div class="hold">Fixed · ' + live('out') + btn('end', 'End Test') + '</div>' : put('Analog Output', 'out')) + put('Primary Variable', 'pv') + put('Ток в петле', 'meter') +
          form('<div class="row">' + [4, 8, 12, 16, 20].map((v) => btn('ma' + v, v, a.fix === v ? 'on' : '')).join('') + '</div>' + inpt('Other', 'ma', a.fix ?? 12, 'mA') + act('Set Output', 'other') + (a.fix !== null ? '' : act('End Test', 'end'))) +
          note('Пока тест включён, ток не следует за уровнем. Для возврата нажмите End Test.');
      case 'tedit': {
        const p = P[a.edit], v = cur(a.edit);
        if (p.o) return p.o.map((x) => btn('o:' + x, x + '<em>' + (v === x ? '✓' : '') + '</em>', 'list')).join('');
        return form(
          (a.edit === 'tag' ? '<label>' + p.t + '<input id="tv" autocomplete="off" maxlength="8" value="' + v + '"></label>' : inpt(p.t, 'tv', p.len ? +F(v / units[a.unit][0], units[a.unit][1]) : v, p.len ? a.unit : p.n)) +
            '<div class="wizKeys bare">' + btn('back', 'Cancel', 'soft') + btn('tok', 'OK', 'act') + '</div>',
        );
      }
      case 'tsend': {
        const keys = Object.keys(a.pend);
        return (a.no ? note('<b>Device rejected the change.</b><br>' + a.no, 'warn') : keys.some((x) => ['lrv', 'urv'].includes(x)) ? note('Ток петли изменится. Контур должен быть в ручном режиме.', 'warn') : '') +
          keys.map((x) => info(P[x].t, shape(x, P[x].v(a)) + ' → <b>' + shape(x, a.pend[x]) + '</b>')).join('') +
          form('<div class="wizKeys three">' + btn('sdrop', 'Discard', 'soft') + btn('back', 'Cancel', 'soft') + btn('sgo', 'Send', 'act') + '</div>');
      }
    }
    return null;
  }

  function action(k, { number, fail }) {
    const a = s(), page = h.page();
    if (k.startsWith('e:')) {
      a.edit = k.slice(2);
      a.stack.push('tedit');
    } else if (k.startsWith('o:') || k === 'tok') {
      const p = P[a.edit];
      let v = k !== 'tok' ? k.slice(2) : a.edit === 'tag' ? document.getElementById('tv').value.trim().toUpperCase() : number('tv');
      if (k === 'tok') {
        if (a.edit !== 'tag' && !isFinite(v)) return (fail('Введите число'), true);
        if (p.len) v = back(v);
        const no = p.ok(v);
        if (no) return (fail(no), true);
      }
      if (v === p.v(a)) delete a.pend[a.edit];
      else a.pend[a.edit] = v;
      a.no = '';
      a.stack.pop();
    } else if (k === 'snd') {
      a.no = '';
      if (page === 'tedit') a.stack.pop();
      if (page !== 'tsend') a.stack.push('tsend');
    } else if (k === 'sdrop') {
      a.pend = {};
      a.no = '';
      a.stack.pop();
    } else if (k === 'sgo') {
      const done = Object.keys(a.pend).map((x) => P[x].t + ' · ' + shape(x, a.pend[x]));
      a.no = send(a);
      if (!a.no) {
        a.pend = {};
        a.stack.pop();
        done.forEach((t) => h.log(t));
        h.choose();
        h.toast('Изменения записаны в прибор');
        return true;
      }
    } else if (k === 'gself') {
      const f = flags(a);
      a.test = f.length ? 'Self Test: ' + f[0][0] : 'Self Test: ошибок электроники нет';
      h.log(a.test);
    } else if (k === 'gtl' || k === 'gtu') {
      const v = back(number('ref')), up = k === 'gtu';
      if (!isFinite(v)) return (fail('Впишите уровень по замеру'), true);
      if (a.fix !== null) return (fail('Завершите Loop Test'), true);
      if (Math.abs(v - a.h) > 25) return (fail('Число не совпадает с замером на ёмкости'), true);
      if (!(up ? M.upperTrim(a, v) : M.lowerTrim(a, v))) return (fail(up ? 'Верхняя точка слишком низко или поправка велика: прибор её не принял' : 'Поправка велика: прибор её не принял'), true);
      h.log((up ? 'Upper' : 'Lower') + ' Sensor Trim · ' + len(v));
      h.toast('Подстройка записана');
    } else return false;
    return (h.render(true), true);
  }

  return {
    key: kind, name: K.name, short: kind.toUpperCase(), icon: 'lt',
    init,
    advance: M.advance,
    output: M.output,
    current: (a) => HartModel.amps(a, M.output(a)),
    sign: (a) => a.lost,
    status,
    hist: (a) => M.clamp(a.pv / a.L) * 20,
    view: () => F(M.output(s())) + '|мА',
    vals() {
      const a = s();
      return { pv: a.lost ? 'Bad' : len(a.pv), out: F(M.output(a)) + ' mA', percent: a.lost ? '—' : F(100 * M.pct(a), 1) + ' %', l: len(a.l), h: len(a.u), real: len(a.h), status: status() };
    },
    body,
    action,
    changed: () => Object.keys(s().pend).length > 0,
    offline: () => Object.assign(s(), { pend: {}, no: '', test: '' }),
    title: (k) => (k === 'tedit' ? P[s().edit]?.t : { service: 'Diagnostics and Service', config: 'Device Setup', alerts: 'Status', tsend: 'Send to Device', trend: 'Trends' }[k]),
    faults: () => Object.entries(M.faults[kind]).map(([k, t]) => [k, t, s().fault === k]),
    fault: (k) => M.setFault(s(), k),
    scheme: (a) => A9Scheme(a, F(h.loop().i) + ' мА'),
    build: () => A9Parts.build(kind),
    hart: 'HART',
    copy: ['Save Config недоступен', 'У Trex нет описания (DD) этого прибора, поэтому файл настроек не читается и не отправляется. Выпишите настройки с экрана Review.'],
    rig: { kind: 'Уровень', name: 'Уровень в ёмкости', unit: 'мм', min: 0, max: K.L, step: 10, value: () => s().h, set: (v) => (s().h = v) },
    pages: { gset: 'Device Setup', gdiag: 'Diagnostics and Service', gtest: 'Test Device', gcal: 'Calibration', gtrim: 'Sensor Trim', glow: 'Lower Sensor Trim', gup: 'Upper Sensor Trim', gbasic: 'Basic Setup', grange: 'Range Values', gdetail: 'Detailed Setup', greview: 'Review' },
    hints: {
      gset: 'Настройка по общему описанию', gdiag: 'Диагностика и обслуживание', gtest: 'Состояние и самопроверка', gcal: 'Подстройка уровня и тока', gtrim: 'Подстройка уровня по замеру', glow: 'Нижняя точка подстройки уровня', gup: 'Верхняя точка подстройки уровня',
      gbasic: 'Тег, единицы, демпфирование, диапазон', grange: 'Уровни для 4 и 20 мА', gdetail: 'Все доступные параметры', greview: 'Обзор настроек', gself: 'Самопроверка электроники',
    },
  };
}
if (typeof module !== 'undefined') module.exports = TrexA9;
