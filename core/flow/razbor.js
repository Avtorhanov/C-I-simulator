/*
 * План разборки теплового расходомера для core/dismantle.js.
 * Доступ к клеммам — РЭ BA01993D, с. 38–40 (зажим, крышка, держатель дисплея, крышка клемм, жилы), датчик — с. 172 и 175, в обратном порядке монтажа.
 * Отсек электроники, снятие корпуса с датчика и фитинг из бобышки в РЭ не описаны: условно.
 * Числа — мм сцены, в план уходят метры.
 */
window.FlowRazbor = (() => {
  const T = THREE,
    m = (v) => v.map((q) => (Array.isArray(q) ? m(q) : q / 1000)),
    AZ = 0.5;
  function plan({ id, parts, HY, REF, FRONT, SIDE, EX, loose, flex }) {
    const C = Math.cos(AZ), S = Math.sin(AZ),
      // Точка кадра: x вправо, y вверх, z к зрителю
      at = (x, y, z = 0) => [x * C + z * S, y, z * C - x * S],
      row = new Map(parts.map((p) => [p.obj, p])),
      all = parts.map((p) => p.obj),
      named = (...n) => all.filter((o) => n.includes(o.name)),
      mid = (list) => {
        const box = new T.Box3();
        for (const o of list) {
          const own = new T.Matrix4().compose(row.get(o).base, o.quaternion, o.scale),
            walk = (q, w) => {
              if (q.geometry) {
                q.geometry.computeBoundingBox();
                box.union(q.geometry.boundingBox.clone().applyMatrix4(w));
              }
              for (const c of q.children) walk(c, w.clone().multiply(new T.Matrix4().compose(c.position, c.quaternion, c.scale)));
            };
          walk(o, own);
        }
        return box.getCenter(new T.Vector3()).toArray().map((v) => v * 1000);
      },
      face = (n, u = [0, 1, 0]) => {
        const N = new T.Vector3(...n).normalize(), R = new T.Vector3(...u).cross(N).normalize(), U = N.clone().cross(R),
          from = new T.Matrix4().makeBasis(R, U, N),
          to = new T.Matrix4().makeBasis(new T.Vector3(C, 0, -S), new T.Vector3(0, 1, 0), new T.Vector3(S, 0, C));
        return new T.Euler().setFromRotationMatrix(to.multiply(from.transpose())).toArray().slice(0, 3);
      },
      steps = [],
      add = (key, name, kind, objs, text, o = {}) => {
        if (!objs.length) return;
        const s = { id: key, name, kind, objs, text, needs: [], ...o };
        for (const k of ['move', 'away', 'pivot']) if (s[k]) s[k] = m(s[k]);
        if (s.out) s.out /= 1000;
        steps.push(s);
      },
      to = (list, x, y, z = 0) => at(x, y, z).map((v, i) => v - mid(list)[i]);
    const Z = [0, 0, 1], X = [1, 0, 0], L = [-1, 0, 0], Y = [0, 1, 0];
    const clamp = named('Зажим крышки'),
      cap = named('Крышка клеммного отсека', 'Стекло крышки', 'Уплотнение крышки'),
      disp = named('Держатель дисплея', 'Дисплей'),
      cord = named('Кабель дисплея'),
      flap = named('Крышка клемм'),
      wires = (k) => all.filter((o) => o.userData.wire === k),
      nuts = named('Гайка ввода', 'Уплотнение ввода'),
      cables = named('Кабель питания', 'Кабель сигнала'),
      glands = named('Кабельный ввод', 'Заглушка ввода'),
      main = named('Главный модуль электроники', 'Переключатель WP', 'Светодиоды'),
      io = named('Модуль ввода-вывода', 'Клеммы'),
      link = named('Шлейф между отсеками', 'Перемычка ввода-вывода'),
      side = named('Крышка отсека электроники', 'Уплотнение крышки электроники'),
      isem = named('Модуль электроники сенсора ISEM'),
      power = named('Модуль питания', 'Стойки плат'),
      bolts = named('Болты поворота корпуса'),
      head = named('Корпус преобразователя', 'Заводская табличка', 'Клемма заземления PE', 'Винт земли внутри'),
      stop = named('Стопорный винт'),
      nut = named('Накидная гайка'),
      peek = named('Уплотнение PEEK'),
      fit = named('Корпус фитинга'),
      sensor = named('Датчик', 'Шкала глубины врезки', 'Наконечник датчика', 'Подогреваемый элемент', 'Датчик температуры газа', 'Провода датчика', 'Отложения', 'Капли конденсата');
    add('clamp', 'Зажим крышки', 'screw', clamp.slice(0, 1), 'Ослабьте зажим крышки ключом-шестигранником 3 мм. Питание уже снято (РЭ, с. 38).', { axis: Z, turns: 3, out: 3, ride: true, also: clamp.slice(1) });
    add('cap', 'Крышка клеммного отсека', 'thread', cap, 'Отверните крышку против часовой стрелки.', { axis: Z, pivot: [0, HY, FRONT], turns: 4, out: 18, needs: ['clamp'], move: [[0, 0, 80], to(cap, -205, 150, 110)], away: to(cap, -215, 130, 40) });
    add('disp', 'Держатель дисплея', 'lift', disp, 'Сожмите выступы держателя сверху и снизу и вытяните его. Кабель дисплея отсоедините от платы.', { needs: ['cap'], also: cord, on: (t) => flex(t > 0.4), move: [[0, 0, 90], to(disp, -205, 20, 110)], away: to(disp, -215, -15, 40) });
    add('flap', 'Крышка клемм', 'lift', flap, 'Откройте крышку клемм: она на петле, на наклейке — назначение клемм.', { needs: ['disp'], move: [[0, 0, 70], to(flap, -200, -110, 100)], away: to(flap, -215, -135, 40) });
    add('power', 'Жилы питания', 'plug', wires('power'), 'Клеммы 1 и 2: отвёртку 3 мм вставьте в прорезь между отверстиями и вытяните жилы (РЭ, с. 40).', { axis: Z, needs: ['flap'], ride: true, on: (t) => loose('power', t > 0.5) });
    add('loop', 'Жилы токового выхода', 'plug', wires('loop'), 'Клеммы 26 и 27: так же освободите жилы 4–20 мА.', { axis: Z, needs: ['flap'], ride: true, on: (t) => loose('loop', t > 0.5) });
    add('nuts', 'Гайка ввода', 'screw', nuts, 'Отверните гайки кабельных вводов: ключи 22 и 24 мм.', { axis: L, turns: 3, out: 8, ride: true, needs: ['power', 'loop'], pivot: nuts.map((o) => [EX - 20, row.get(o).base.y * 1000, 77]) });
    add('cables', 'Кабели', 'slide', cables, 'Вытяните кабели через вводы вместе с жилами.', { needs: ['nuts'], also: [...nuts, ...all.filter((o) => o.userData.wire)], move: [[-70, 0, 0]], away: to(cables, -120, -200, -60), ms: 1500 });
    add('glands', 'Кабельные вводы', 'screw', glands, 'Выверните вводы M20 и заглушку.', { axis: L, turns: 5, out: 20, needs: ['cables'], pivot: glands.map((o) => [EX, row.get(o).base.y * 1000, 77]), move: [[-50, 0, 0]], away: [-70, -150, 30] });
    add('main', 'Главный модуль электроники', 'lift', main, 'Главный модуль: светодиоды, сервисный разъём, переключатель WP. Шлейфы к отсеку электроники и перемычка модуля ввода-вывода отсоединяются вместе с ним. Замену модуля проводит обученный персонал. Порядок снятия и разъёмы условные.', { needs: ['flap'], also: link, move: [[0, 0, 95]], away: to(main, 90, 335, 40) });
    add('io', 'Модуль ввода-вывода', 'lift', io, 'Модуль ввода-вывода с клеммами. Его меняют при F275 и F803. Порядок снятия условный.', { needs: ['power', 'loop', 'main'], move: [[0, 0, 95]], away: to(io, -40, 335, 40) });
    add('side', 'Крышка отсека электроники', 'thread', side, 'Отверните крышку отсека электроники.', { axis: X, pivot: [SIDE, HY, 0], turns: 4, out: 18, move: [[70, 0, 0]], away: to(side, 215, 150, 20) });
    add('isem', 'Модуль электроники сенсора ISEM', 'lift', isem, 'Модуль ISEM греет элемент и меряет мощность. Шлейф к главному модулю уже снят. Порядок снятия условный.', { needs: ['side', 'main'], move: [[95, 0, 0]], away: to(isem, 215, 20, 20), turn: face(X) });
    add('psu', 'Модуль питания', 'lift', power, 'Модуль питания. После отключения подождите: конденсаторы разряжаются.', { needs: ['isem'], move: [[125, 0, 0]], away: to(power, 215, -100, 20), turn: face(X) });
    add('bolts', 'Болты поворота корпуса', 'screw', bolts, 'Ослабьте винты у основания корпуса ключом 4 мм: так его поворачивают на трубке (РЭ, момент 7 Н·м).', { axis: bolts.map((_, i) => { const a = ((45 + 90 * i) * Math.PI) / 180; return [Math.cos(a) * 0.82, -0.57, Math.sin(a) * 0.82]; }), turns: 3, out: 3, ride: true, pivot: bolts.map((_, i) => { const a = ((45 + 90 * i) * Math.PI) / 180; return [42.5 * Math.cos(a), HY - 107, 42.5 * Math.sin(a)]; }) });
    add('head', 'Корпус преобразователя', 'lift', head, 'Условно: корпус снят с датчика, чтобы показать детали. Для очистки прибор вынимают целиком (РЭ, с. 172).', {
      needs: ['io', 'main', 'psu', 'glands', 'bolts'], also: [...clamp, ...bolts], move: [[0, 60, 0]], away: [0, 46, 0], ms: 1500,
    });
    add('stop', 'Стопорный винт', 'screw', stop, 'Выверните два стопорных винта накидной гайки: шестигранник 3 мм.', { axis: stop.map((_, i) => { const a = i ? 0.45 + Math.PI : -0.45; return [Math.sin(a), 0, Math.cos(a)]; }), pivot: stop.map((_, i) => { const a = i ? 0.45 + Math.PI : -0.45; return [14 * Math.sin(a), HY + REF - 7.6, 14 * Math.cos(a)]; }), turns: 5, out: 9, away: stop.map((_, i) => (i ? [70, -20, -10] : [70, -8, 20])) });
    add('nut', 'Накидная гайка', 'thread', nut, 'Сбросьте давление в трубе! Затем отверните накидную гайку ключом 36 мм.', { axis: Y, pivot: [0, HY + REF, 0], turns: 4, out: 14, needs: ['stop', 'head'], move: [[0, 90, 0]], away: to(nut, 118, 0, 40) });
    add('sensor', 'Датчик', 'slide', sensor, 'Вытяните датчик вверх без перекоса. Элементами ни к чему не прикасайтесь, защитный кожух не снимайте.', { needs: ['nut'], move: [[0, 190, 0], [to(sensor, -70, 0)[0], 190, to(sensor, -70, 0, 60)[2]]], away: to(sensor, -78, -40, 70), ms: 2100 });
    add('peek', 'Уплотнение PEEK', 'lift', peek, 'Снимите обжимное кольцо PEEK. Уплотняемые поверхности берегите от касания.', { needs: ['sensor'], move: [[0, 60, 0]], away: to(peek, 118, -34, 40) });
    add('fit', 'Корпус фитинга', 'thread', fit, 'Выверните корпус фитинга G1" из бобышки: ключ 41 мм. Только без давления. Порядок условный.', { axis: Y, pivot: [0, HY + REF - 40, 0], turns: 6, out: 22, needs: ['peek'], move: [[0, 70, 0]], away: to(fit, 118, -78, 40) });
   
    return {
      id, steps,
      source: 'РЭ BA01993D/53/RU/03.23-00, с. 38–40 (клеммы), с. 172 и 175 (датчик). Электроника, корпус и фитинг — условно',
      prep: 'снимите питание. Для датчика сбросьте давление в трубе и дайте прибору остыть',
      scope: () => all.filter((o) => !o.userData.hidden),
    };
  }
  return { plan };
})();
