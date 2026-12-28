// Страницы приложения «Диагностика токовой петли» и стендовых неисправностей для экрана Trex.
function TrexLoopApp(h) {
  const { btn, item, note, act, form, inpt, put, F, T } = h;
  const c = (x, n = 2) => F(x, n).replace('.', ',');
  const pick = (key, list, on) =>
    '<div class="row">' + list.map(([v, t]) => btn(key + v, t, on === v ? 'on' : '')).join('') + '</div>';
  const cap = (t) => '<div class="cap">' + t + '</div>';
  function solve() {
    const s = h.s(),
      p = h.p();
    return h.i() === 1 ? T.solve(p, null, s.dcs) : T.solve(p, h.want());
  }
  function vals() {
    const p = h.p(),
      r = h.loop(),
      m = T.reading(p, r);
    return {
      lv: m.v == null ? '—' : c(m.v, 1) + ' В',
      li: m.i == null ? '—' : c(m.i) + ' мА',
      dcs: h.i() === 1 ? 'выход ' + c(h.s().dcs) + ' мА' : p.ext && !p.on ? c(r.dcs) + ' мА' : 'отключён',
      src: p.src == null ? 'Выкл' : c(p.src) + ' мА',
      meter: c(r.i) + ' мА',
    };
  }
  function body(k) {
    const p = h.p(),
      pos = h.i() === 1;
    if (k === 'app') {
      let t =
        '<div class="gauges"><div>Напряжение<b data-v="lv"></b></div><div>Ток<b data-v="li"></b></div></div>' +
        (p.trip ? note(p.trip, 'warn') : '');
      if (p.ask === 'start')
        return (
          t +
          note('Клапан сейчас переместится. Убедитесь, что это безопасно для процесса. С каким током включить позиционер?', 'warn') +
          form(pick('lst', [['4', '4 мА · 0 %'], ['20', '20 мА · 100 %']]) + act('Отмена', 'lcancel'))
        );
      if (p.ask === 'leave')
        return (
          t +
          note('Какой ток оставить позиционеру?', 'warn') +
          form(pick('llv', [['4', '4 мА'], ['20', '20 мА'], ['now', 'Текущий']]))
        );
      if (p.src != null && !p.quiet)
        t +=
          '<div class="hold">Задатчик тока · <span data-v="src"></span>' +
          btn('lsrc', 'Выключить') +
          '</div>' +
          form(
            pick('lma', [4, 8, 12, 16, 20].map((v) => [String(v), v]), String(p.goal)) +
              '<div class="row">' + btn('ldn', '− ' + c(p.step, 2)) + btn('lup', '+ ' + c(p.step, 2)) + '</div>' +
              inpt('Другое значение', 'lmaIn', p.goal, 'мА') +
              act('Задать', 'lset') +
              '<span>Длительность изменения тока, с на 0–100 %</span>' +
              pick('lrm', [['0', 'Скачок'], ['10', '10'], ['30', '30']], String(p.ramp)),
          );
      return (
        t +
        cap('Клеммы коммуникатора') +
        '<div class="pickrow">' + pick('lw', [['hart', 'HART'], ['pwr', 'HART + pwr'], ['ma', 'мА']], p.wires) + '</div>' +
        cap('Где подключены щупы') +
        '<div class="pickrow">' + pick('lpt', [['cab', 'Шкаф'], ['box', 'Коробка'], ['dev', 'Прибор']], p.point) + '</div>' +
        item('Питание петли', 'lpower', p.on ? 'Вкл' : 'Выкл') +
        (p.src == null || p.quiet ? item('Задатчик тока', 'lsrc', p.quiet ? 'удерживает ' + c(p.src) : 'Выкл') : '') +
        cap('Петля стенда') +
        item(pos ? 'Выход РСУ' : 'Внешнее питание 24 В', 'lext', p.ext ? 'подключено' : 'отключено') +
        item('Прибор в петле', 'ldev', p.dev ? 'да' : 'нет') +
        put(pos ? 'Канал РСУ' : 'Вход РСУ', 'dcs') +
        item('Как это работает', 'lhelp')
      );
    }
    if (k === 'lhelp')
      return note(
        '<b>HART</b> — напряжение в точке подключения, петля питается снаружи.<br><b>мА</b> — ток через тестовые клеммы прибора, петля не разрывается.<br><b>HART + pwr</b> — коммуникатор сам питает прибор, внешнего источника быть не должно. Если на клеммах уже 8 В или больше, питание не подаётся.',
      ) + note(
        'Одновременно подключать HART и HART + pwr нельзя. Резистор 250 Ом параллельно клеммам не ставят: при питании датчика от Trex резистор 167 Ом уже внутри коммуникатора. Перед задатчиком и Loop Test переведите контур в ручной режим.',
        'warn',
      );
    if (k === 'faults')
      return (
        note('Неисправность вносится в виртуальный стенд. Найдите её по показаниям и устраните.') +
        h.faults().map(([key, t, on]) => item(t, 'flt:' + key, on ? '✓' : '')).join('')
      );
  }
  const drop = (p) => {
    p.ask = '';
    p.quiet = false;
    p.trip = '';
  };
  // Возвращает true, если действие обработано
  function action(a, number) {
    if (!/^(l(w|pt|st|ma|rm|lv)(hart|pwr|ma|cab|box|dev|now|\d+)|lpower|lsrc|lext|ldev|ldn|lup|lset|lcancel)$/.test(a)) return false;
    const p = h.p(),
      r = h.loop(),
      pos = h.i() === 1,
      say = (t) => {
        p.trip = t;
        if (t) h.toast(t);
      };
    if (a === 'lcancel') drop(p);
    else if (a.startsWith('lw')) {
      if (p.on || p.src != null) say('Сначала выключите питание петли и задатчик');
      else {
        p.wires = a.slice(2);
        say(p.wires === 'ma' && p.point !== 'dev' ? 'Тестовые клеммы есть только на приборе' : '');
      }
    } else if (a.startsWith('lpt')) {
      if (p.on || p.src != null) say('Сначала выключите питание петли и задатчик');
      else {
        p.point = a.slice(3);
        say(p.wires === 'ma' && p.point !== 'dev' ? 'Тестовые клеммы есть только на приборе' : '');
      }
    } else if (a === 'lpower') {
      if (!p.on && p.point !== 'dev') say('Подключите щупы к клеммам прибора');
      else if (!p.on && pos) {
        const t = p.wires === 'pwr' && r.v < 8 && p.dev ? '' : T.power({ ...p }, r);
        if (t) say(t);
        else Object.assign(p, { ask: 'start', trip: '' });
      } else {
        const was = p.on,
          t = T.power(p, r);
        if (was) drop(p);
        say(t);
        if (!t) h.log((p.on ? 'Питание петли подано' : 'Питание петли снято'));
      }
    } else if (a.startsWith('lst')) {
      T.power(p, r);
      drop(p);
      p.src = p.goal = +a.slice(3);
      h.log('Питание петли · позиционер ' + p.src + ' мА');
    } else if (a.startsWith('llv')) {
      if (a !== 'llvnow') p.src = p.goal = +a.slice(3);
      p.goal = p.src;
      p.ask = '';
      p.quiet = true;
    } else if (a === 'lsrc') {
      if (p.quiet) p.quiet = false;
      else if (pos && p.on && p.src != null) p.ask = 'leave';
      else {
        const t = T.source(p, !pos);
        say(t);
        if (!t) h.log('Задатчик тока ' + (p.src == null ? 'выключен' : 'включён'));
      }
    } else if (a === 'lext' || a === 'ldev') {
      if (p.on || p.src != null) say('Сначала выключите питание петли и задатчик');
      else {
        const f = a.slice(1);
        p[f] = !p[f];
        p.trip = '';
      }
    } else if (a.startsWith('lrm')) p.ramp = +a.slice(3);
    else {
      const v = a === 'lset' ? number('lmaIn') : a === 'ldn' ? p.goal - p.step : a === 'lup' ? p.goal + p.step : +a.slice(3);
      say(T.set(p, v));
    }
    h.render(true);
    return true;
  }
  return {
    solve, vals, body, action,
    pages: { app: 'Токовая петля', lhelp: 'Клеммы и питание', faults: 'Неисправности стенда' },
    hints: { app: 'Диагностика токовой петли', lpower: 'Питание прибора от коммуникатора', lsrc: 'Коммуникатор сам задаёт ток', lext: 'Источник 24 В в шкафу РСУ', ldev: 'Прибор подключён к проводам петли' },
  };
}
