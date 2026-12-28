/*
ТЭКФЛЕКС на стенде AMS Trex. Прибор-дополнение для таблицы plug в ui.js.
Источник — РЭ ГРВТ.407629.001, версия 11 (06.2026): исполнение АЦ — 4–20 мА + HART 7 (табл. 1, прил. В), тег, сообщение и дескриптор — поля HART,
настройки прибора доступны только своими командами HART (табл. В2, команда 150 и дальше). О DD-файле для коммуникатора в РЭ нет ни слова:
настраивают с индикатора (§2.5) или программой Конфигуратор ТЭКФЛЕКС на ПК, там же сохраняют настройки в файл и грузят в другой прибор (§2.4.13).
Поэтому Trex видит прибор по общему описанию: меню — по руководству Trex, §3.14.2 «Device Setup options», запрет Save Config и Send Config — §3.3.
Из записи оставлен тег: это универсальная команда HART.
Условно: состав меню по общему описанию для этого прибора, вид листа настроек.
*/
function TrexTek(h) {
  const { btn, item, info, note, act, form, live, put, F } = h,
    M = LevelModel;
  const s = () => h.s();
  const mm = (v) => String(Math.round(v * 1000)).replace('-', '−');
  const text = { ok: 'Норма', empty: 'Резервуар пуст', full: 'Поверхность в мёртвой зоне', probe: 'Код 3: стержень не подключён', lost: 'Код 22: нет перехода газ–среда' };
  const bad = (a = s()) => ['lost', 'probe'].includes(a.r?.status);
  const settle = (a) => ((a.r = M.analyse(a)), a.r.d !== undefined && (a.pv = M.levelOf(a, a.r.d)), a);
  const init = () => TekMenu.prepare(settle(Object.assign(M.init('tekflex'), { tag: 'LT-302' })));
  // Лист настроек: что выписать с исходного и что повторить на новом. own — своё у каждого прибора
  const alarms = { hi: '> 21 мА', lo: '< 3,8 мА', frz: 'Заморозить' };
  const sheet = [
    { k: 'L', t: 'L ЧЭ, мм', path: ['Настройка', 'L ЧЭ, мм'], v: (a) => mm(a.L), own: 'по бирке этого зонда' },
    { k: 'eps', t: 'е, жидкости', path: ['Настройка', 'е, жидкости'], v: (a) => String(a.eps) },
    { k: 'base', t: 'Базовое смещение, мм', path: ['Настройка', 'Базовое смещение'], v: (a) => mm(a.base), own: 'длина зонда минус высота ёмкости' },
    { k: 'l', t: 'Диапазон · Минимум, мм', path: ['Переменные HART', 'Перв. перем. (PV)', 'Диапазон', 'Минимум'], v: (a) => mm(a.l) },
    { k: 'h', t: 'Диапазон · Максимум, мм', path: ['Переменные HART', 'Перв. перем. (PV)', 'Диапазон', 'Максимум'], v: (a) => mm(a.h) },
    { k: 'd', t: 'Время демпфирования, с', path: ['Переменные HART', 'Перв. перем. (PV)', 'Время демпфирования'], v: (a) => String(Math.round(a.d)) },
    { k: 'alarm', t: 'Ток аварии', path: ['Переменные HART', 'Перв. перем. (PV)', 'Ток аварии'], v: (a) => alarms[a.alarm] },
    { k: 'thr', t: 'Порог уровня, мВ', path: ['Рефлектограмма', 'Порог уровня', 'Ввести'], v: (a) => String(a.thr) },
    { k: 'hold', t: 'Строб уровня, мм', path: ['Рефлектограмма', 'Строб уровня', 'Ввести'], v: (a) => mm(a.hold) },
  ];
  // Второй прибор: своя ёмкость и зонд, заводские (учебные) настройки
  const second = {
    init() {
      const a = Object.assign(M.init('tekflex'), { tag: 'NEW-TEK', tank: { H: 2.8, L: 2.7 } });
      TekMenu.prepare(a);
      Object.assign(a, { L: 2.7, base: 0, hold: 0, thr: 700, l: 0, h: 2.7, d: 1, alarm: 'hi', eps: 80 });
      return settle(a);
    },
    source: () => TekMenu.prepare(settle(Object.assign(M.init('tekflex'), { tag: 'LT-302', eps: 80, l: 0.3, h: 2.5, d: 2, alarm: 'lo', thr: 1500, hold: 0.2 }))),
  };
  // Выписанное держим у стенда: между приборами переходят с листом в руках
  const note1 = { rows: null };
  function write() {
    note1.rows = Object.fromEntries(sheet.map((x) => [x.k, x.v(s())]));
  }
  const need = (x, a) => (x.k === 'L' ? mm(M.rod(a)) : x.k === 'base' ? mm(M.rod(a) - M.depth(a)) : note1.rows?.[x.k]);

  // Индикатор поверх сцены: клавиши работают без Trex, как на приборе
  let box;
  function panel() {
    if (!box) {
      box = document.createElement('div');
      box.id = 'tekBox';
      box.innerHTML = '<button data-a="tlcd" class="tekSwap"></button><div class="tekLcd">' + TekLcd.frame + '</div>';
      document.getElementById('scene').append(box);
      box.addEventListener('click', (e) => {
        const k = e.target.closest('button')?.dataset.a;
        if (!k) return;
        e.stopPropagation();
        if (k === 'tlcd') return look();
        const a = s(),
          was = a.menu.msg;
        TekMenu.press(a, k.slice(3));
        if (a.menu.msg === 'Сохранено' && was !== a.menu.msg) h.log('Индикатор · настройка сохранена');
        show();
        if (['tsheet', 'tset', 'overview'].includes(h.page())) h.render(true);
      });
    }
    return box;
  }
  function look() {
    const a = s();
    a.look = a.look === 'lcd' ? null : 'lcd';
    show();
    h.render(true);
  }
  function show() {
    const a = s(),
      on = a.kind === 'tekflex',
      b = panel();
    b.hidden = !on || a.look === 'leads' || (!a.online && a.look !== 'lcd');
    if (b.hidden) return;
    const open = a.look === 'lcd';
    b.classList.toggle('open', open);
    const t = open ? 'Показать прибор' : 'Индикатор';
    if (b.firstChild.textContent !== t) b.firstChild.textContent = t;
    if (open) TekLcd.draw(b.querySelector('#lcd'), a);
  }
  const current = (a) => HartModel.amps(a, M.output(a));
  const status = () => (bad() ? 'Failure' : M.pct(s()) > 1.001 || M.pct(s()) < -0.001 ? 'Range' : 'Good');
  const table = () => {
    const a = s(),
      r = note1.rows;
    return (
      '<div class="cfTab"><div><b>Параметр</b><b>' + (a.spare ? 'Нужно' : 'Выписано') + '</b><b>В приборе</b></div>' +
      sheet.map((x) => {
        const want = a.spare ? (r ? need(x, a) : '—') : r?.[x.k] || '—',
          now = x.v(a),
          same = want === now;
        return '<div' + (r && !same ? ' class="diff"' : '') + '><span>' + (r ? (same ? '✓ ' : '≠ ') : '') + x.t + (a.spare && x.own ? '<small>' + x.own + '</small>' : '') + '</span><span>' + want + '</span><span>' + now + '</span></div>';
      }).join('') + '</div>'
    );
  };
  function body(k) {
    const a = s();
    switch (k) {
      case 'overview':
        return note('Общее описание (generic DD): у Trex нет файла для этого прибора. Доступны переменные, тег и сведения о приборе.', 'warn') + put('Primary Variable', 'pv') + put('Analog Output', 'out') + put('Percent of Range', 'percent') + item('Лист настроек', 'tsheet') + item(a.look === 'lcd' ? 'Убрать индикатор' : 'Индикатор и клавиши', 'tlcd');
      case 'config':
        return item('Device Setup', 'tset') + item('Лист настроек', 'tsheet') + item(a.look === 'lcd' ? 'Убрать индикатор' : 'Индикатор и клавиши', 'tlcd');
      case 'tset':
        return item('Process Variables', 'vars') + item('Diagnostics and Service', 'tdiag') + item('Basic Setup', 'tbasic') + item('Review', 'treview');
      case 'service':
      case 'tdiag':
        return item('Состояние прибора', 'alerts', live('status')) + item('Process Variables', 'vars') + (k === 'service' ? item('Trends', 'trend') : '') + note('Loop Test и калибровка — команды из описания прибора, его у Trex нет. Фиксированный ток ТЭКФЛЕКС задают программой Конфигуратор ТЭКФЛЕКС, поле «Поверка». На стенде выход проверяют изменением уровня.');
      case 'vars':
      case 'more':
        return put('Primary Variable', 'pv') + put('Analog Output', 'out') + put('Percent of Range', 'percent') + put('Upper Range Value', 'h') + put('Lower Range Value', 'l') + put('Замер вручную', 'real');
      case 'tbasic':
        return item('Tag', 'tag', a.tag) + info('Unit', 'mm') + info('Damping', Math.round(a.d) + ' s') + put('Upper Range Value', 'h') + put('Lower Range Value', 'l') + note('Диапазон и демпфирование через общее описание здесь только читаются. Меняйте их на индикаторе: Переменные HART → Перв. перем. (PV).');
      case 'treview':
        return info('Tag', a.tag) + info('Universal Revision', 'по прибору') + put('Primary Variable', 'pv') + put('Upper Range Value', 'h') + put('Lower Range Value', 'l') + info('Damping', Math.round(a.d) + ' s') + info('Write Protect', '—');
      case 'id':
        return info('Manufacturer', 'не определён') + info('Model', 'ТЭКФЛЕКС · волноводный') + info('HART Tag', a.tag) + info('Описание', 'Generic') + note('Прибор отвечает по HART 7. В РЭ нет описания (DD) для коммуникатора: настраивают с индикатора или программой Конфигуратор ТЭКФЛЕКС на ПК.') + item('Документация', 'help');
      case 'alerts':
        return note(text[a.r?.status] || 'Норма', bad() ? 'warn' : 'success') + put('Primary Variable', 'pv') + put('Analog Output', 'out') + note('Код состояния прибор показывает на индикаторе.') + item(a.look === 'lcd' ? 'Убрать индикатор' : 'Индикатор и клавиши', 'tlcd') + item('Журнал', 'record');
      case 'cfplate':
        return info('Обозначение по схеме', a.spare ? 'LT-304' : 'LT-302') + info('Длина зонда по бирке', mm(M.rod(a)) + ' мм') + info('Высота ёмкости по рулетке', mm(M.depth(a)) + ' мм') + info('Уровень по замеру', mm(a.level) + ' мм') + note('Базовое смещение = длина зонда − высота ёмкости: ' + mm(M.rod(a)) + ' − ' + mm(M.depth(a)) + ' = ' + mm(M.rod(a) - M.depth(a)) + ' мм.');
      case 'tsheet':
        return (
          note(note1.rows ? (a.spare ? 'Повторите настройки на индикаторе. Длина зонда и базовое смещение у этого прибора свои, память помех обучают заново.' : 'Лист заполнен с прибора ' + note1.tag + '.') : 'Через Trex файл настроек ТЭКФЛЕКС не переносится: нет DD. Выпишите настройки с индикатора и повторите на новом приборе. На ПК это делает Конфигуратор ТЭКФЛЕКС: Файл → Сохранить параметры устройства.') +
          table() + (a.spare ? '' : form(act('Выписать настройки', 'twrite'))) + item(a.look === 'lcd' ? 'Убрать индикатор' : 'Индикатор и клавиши', 'tlcd') + item('Бирка и замеры', 'cfplate')
        );
    }
    return null;
  }
  const word = (a) => (Math.abs(a.pv) < 0.0005 ? '0' : mm(a.pv));
  return {
    key: 'tekflex', name: 'ТЭКФЛЕКС', short: 'ТЭКФЛЕКС', icon: 'lt', second, noted: note1,
    done: (a) => !!note1.rows && sheet.every((x) => need(x, a) === x.v(a)),
    init,
    advance: M.advance,
    output: M.output,
    current,
    sign: (a) => a.r?.status,
    status,
    hist: (a) => (a.pv / M.H) * 20,
    view: () => (bad() ? 'Err|код ' + M.code(s()) : word(s()) + '|мм'),
    vals() {
      const a = s();
      return { pv: bad() ? 'Invalid' : word(a) + ' mm', out: F(M.output(a)) + ' mA', percent: F(100 * M.pct(a), 1) + ' %', l: mm(a.l) + ' mm', h: mm(a.h) + ' mm', real: mm(a.level) + ' мм', status: status() };
    },
    paint: show,
    body,
    action(a) {
      if (a === 'tlcd') return (look(), true);
      if (a === 'twrite') {
        write();
        note1.tag = s().tag;
        h.log('Настройки выписаны');
        h.toast('Настройки выписаны на лист');
        return (h.render(true), true);
      }
      return false;
    },
    faults: () => Object.entries(M.faults).map(([k, t]) => [k, t, s().fault === k]),
    fault: (k) => M.setFault(s(), k),
    scheme: (a) => LevelScheme(a, F(h.loop().i) + ' мА'),
    build: () => LevelParts.build('tekflex'),
    leave: () => box && show(), // сменили прибор: индикатор прячется
    rig: { kind: 'Уровень', name: 'Уровень продукта', unit: 'м', min: 0, max: 2.75, step: 0.05, value: () => s().level, set: (v) => (s().level = v) },
    pages: { tset: 'Device Setup', tdiag: 'Diagnostics and Service', tbasic: 'Basic Setup', treview: 'Review', tsheet: 'Лист настроек' },
    hints: { tset: 'Настройка по общему описанию', tdiag: 'Диагностика и обслуживание', tbasic: 'Тег, единицы, демпфирование, диапазон', treview: 'Обзор параметров', tsheet: 'Таблица для переноса настроек вручную', tlcd: 'Экран прибора и клавиши ESC, −, +, ENT' },
  };
}
