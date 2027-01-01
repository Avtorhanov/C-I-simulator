/*
 * Планы разборки ADL9 и AML9 для core/dismantle.js. Порядок условный: в ТО A9 Systems разборка не описана.
 * Показаны узлы, которые там названы: буёк с цепочкой, торсионная трубка, поплавок с магнитом, указатель, зонд, преобразователь.
 * Числа — мм сцены, в план уходят метры.
 */
const A9Razbor = (() => {
  const off = 'закройте отсечные вентили, сбросьте давление и слейте колонку через дренаж, снимите питание. Взрывонепроницаемую крышку под напряжением не открывать',
    source = 'Порядок условный: разборка в технической документации не описана';
  // Общая часть: преобразователь. yaw — куда смотрит окно, X — где лежат снятые детали
  function head(s, yaw, X, tops, down, loose) {
    const { named, mid, face, add, at, minus } = s,
      N = [Math.sin(yaw), 0, Math.cos(yaw)], B = N.map((v) => -v), n = (v, d) => v.map((q) => q * d),
      put = (list, x, y, z = 30) => minus(at(x, y, z), mid(list)),
      front = named('Крышка с окном', 'Стекло окна'), lcd = named('Блок индикации', 'Стекло экрана', 'Подсветка экрана', 'Плата индикатора', 'Разъём индикатора', 'Экран', 'Клавиша'), main = named('Плата электроники'), posts = named('Стойка индикатора'), tape = named('Шлейф индикатора'),
      rear = named('Крышка клемм'), wires = named('Жилы кабеля'), block = named('Клеммный блок'), cable = named('Кабель петли', 'Кабельный ввод');
    const sense = named('Провода тензорезисторов', 'Провода катушки', 'Провода герконов').sort((a, b) => b.visible - a.visible);
    const back = (list, x, y) => ({ move: [n(B, 70), put(list, x, tops, -40), put(list, x, tops - 10, 60)], away: put(list, x, y) });
    add('front', 'Крышка с окном', 'thread', front, 'Отверните крышку с окном против часовой стрелки.', { axis: N, pivot: mid(front), turns: 5, out: 16, move: n(N, 70), away: put(front, X, 60), turn: face(N) });
    add('tape', 'Шлейф индикатора', 'plug', tape, 'Отстегните шлейф от блока индикации.', { axis: N, needs: ['front'], ride: true, on: (t) => loose.tape(t) });
    add('lcd', 'Блок индикации', 'lift', lcd, 'Выньте блок индикации с клавишами.', { needs: ['tape'], move: n(N, 80), away: put(lcd, X, -8), turn: face(N) });
    add('sense', sense[0].name, 'plug', sense, 'Снимите с платы фишку проводов датчика.', { axis: N, needs: ['lcd'], ride: true, on: (t) => loose.sense(t) });
    add('posts', 'Стойка индикатора', 'screw', posts, 'Выверните три стойки: они же прижимают плату.', { axis: N, turns: 4, out: 10, needs: ['lcd'], ride: true });
    add('main', 'Плата электроники', 'lift', main, 'Выньте плату электроники.', { needs: ['sense', 'posts'], also: [...posts, ...tape], move: n(N, 90), away: put(main, X, -62), turn: face(N) });
    add('rear', 'Крышка клемм', 'thread', rear, 'Отверните заднюю крышку: за ней клеммы «+», «−» и земля.', { axis: B, pivot: mid(rear), turns: 5, out: 16, ...back(rear, X + 62, 60), turn: face(B) });
    add('wires', 'Жилы кабеля', 'plug', wires, 'Ослабьте винты клемм, отсоедините жилы.', { axis: B, needs: ['rear'], ride: true, out: 5, move: n(B, 5) });
    add('cable', 'Кабель петли', 'slide', cable, 'Вытяните кабель вместе с вводом.', { needs: ['wires'], also: wires, move: [down], away: down.map((v) => v * 6) });
    add('block', 'Клеммный блок', 'lift', block, 'Выньте клеммный блок.', { needs: ['cable'], ...back(block, X + 62, -8), turn: face(B) });
    return { gone: new Set([...front, ...lcd, ...tape, ...posts, ...main, ...rear, ...wires, ...cable, ...block]), put };
  }
  const HEAD = ['Корпус преобразователя', 'Заглушка ввода', 'Стойка платы', 'Проходные контакты', 'Провода тензорезисторов', 'Провода катушки', 'Провода герконов', 'Соединительная муфта'];
  function adl9({ id, parts, HIGH, TOP, loose }) {
    const s = LevelRazbor.stand(parts, 0.3, 1), { named, add, mid, all } = s,
      { put } = head(s, 0, 128, 300, [0, -40, 0], loose);
    const nuts = named('Гайка шпильки').filter((o) => o.position.y * 1000 > HIGH + 20 || mid([o])[1] > HIGH + 20),
      low = named('Гайка шпильки').filter((o) => !nuts.includes(o)),
      cap = [...named('Верхний фланец', 'Шпилька'), ...low], buoy = named('Буёк', 'Проушина буйка', 'Цепочка подвески'),
      gasket = named('Прокладка камеры').filter((o) => mid([o])[1] > HIGH + 20),
      unit = [...named(...HEAD, 'Корпус чувствительного узла', 'Уплотнение узла', 'Патрубок торсионной трубки', 'Торсионная трубка', 'Риска закручивания', 'Передающий стержень', 'Кулачок стержня', 'Балка с тензорезисторами', 'Рычаг')];
    add('nuts', 'Гайка шпильки', 'screw', nuts, 'Отверните гайки верхнего фланца крест-накрест.', { axis: [0, 1, 0], turns: 4, out: 14, away: nuts.map((o) => { const c = mid([o]); return [-c[0] * 0.2 - 60, 60, -c[2] * 0.2]; }) });
    add('cap', 'Верхний фланец', 'lift', cap, 'Поднимите верхний фланец со шпильками.', { needs: ['nuts'], also: gasket, move: [0, 70, 0], away: put(cap, -40, 285, 0) });
    add('buoy', 'Буёк', 'lift', buoy, 'Снимите цепочку с рычага и поднимите буёк через камеру.', { needs: ['cap'], move: [[0, 330, 0], put(buoy, 62, 330, 40)], away: put(buoy, 62, -60, 50), ms: 1900 });
    add('unit', 'Чувствительный узел', 'slide', unit, 'Выдвиньте чувствительный узел: рычаг, торсионная трубка, стержень и тензомеханизм — одно целое.', { needs: ['buoy', 'cable', 'block', 'main'], move: [90, 0, 0], away: [96, 40, 0] });
    return { id, steps: s.steps, source, prep: off, scope: () => all.filter((o) => o.visible && !/сила|Вес буйка/.test(o.name)) };
  }
  function aml9({ id, parts, HIGH, loose }) {
    const s = LevelRazbor.stand(parts, 0.3, 1), { named, add, mid, all } = s,
      { put } = head(s, -0.55, 104, 300, [-30, -8, -10], loose), X = 104;
    const bands = named('Хомут зонда').filter((o) => Math.abs(mid([o])[0]) > 4),
      probe = named(...HEAD, 'Зонд преобразователя', 'Гайка зонда', 'Волновод MST', 'Демпфер волновода', 'Приёмная катушка', 'Герконы MLT с резисторами', 'Замкнутый геркон'),
      gauge = named('Корпус указателя', 'Линейка', 'Пластины указателя', 'Стекло указателя'),
      nuts = named('Гайка шпильки').filter((o) => mid([o])[1] < HIGH - 340 && mid([o])[1] < Math.min(...named('Прокладка фланца').map((q) => mid([q])[1]))),
      blind = [...named('Глухой фланец', 'Шпилька', 'Прокладка фланца', 'Дренажный кран', 'Ручка дренажа'), ...named('Гайка шпильки').filter((o) => !nuts.includes(o))],
      float = named('Поплавок', 'Магнит поплавка');
    add('gauge', 'Указатель', 'lift', gauge, 'Ослабьте хомуты и снимите указатель с пластинами: он не касается продукта.', { move: [0, 0, 60], away: put(gauge, -40, 0, 130) });
    add('bands', 'Хомут зонда', 'lift', bands, 'Снимите хомуты зонда.', { move: [40, 0, 0], away: [60, 0, 40] });
    add('probe', 'Зонд преобразователя', 'slide', probe, 'Снимите зонд с колонки. Он стоит снаружи, колонку для этого не вскрывают.', { needs: ['bands', 'cable', 'block', 'main'], move: [40, 0, 0], away: put(probe, 48, 0, 40) });
    add('nuts', 'Гайка шпильки', 'screw', nuts, 'Отверните гайки нижнего фланца крест-накрест.', { axis: [0, -1, 0], turns: 4, out: 12, away: nuts.map(() => [0, -46, 0]) });
    add('blind', 'Глухой фланец', 'lift', blind, 'Опустите глухой фланец с дренажным краном.', { needs: ['nuts'], also: nuts, move: [0, -60, 0], away: put(blind, 100, -236, 30) });
    add('float', 'Поплавок', 'slide', float, 'Выньте поплавок снизу. Магнит стоит в его верхней части: верх и низ не путать.', { needs: ['blind'], move: put(float, 0, -300, 0), away: put(float, 0, -300, 40) });
    void X;
    return { id, steps: s.steps, source, prep: off, scope: () => all.filter((o) => o.visible && !/мпульс|волна|Поле/.test(o.name)) };
  }
  return { adl9, aml9 };
})();
