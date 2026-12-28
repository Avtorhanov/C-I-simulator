/*
 * План разборки температурника для core/dismantle.js.
 * Порядок — обратный монтажу «таблетки» на резьбовом датчике: РЭ 00809-0200-4728 ред. SF, §3.4.3, с. 65–66
 * (гильза → удлинитель → датчик → головка → жилы через канал → винты → питание → крышка) и краткое руководство
 * 00825-0200-4728 ред. LI, раздел монтажа. Снятие кабельного ввода и гильзы в РЭ не описано: условно.
 * Числа — мм сцены, в план уходят метры.
 */
window.TempRazbor = (() => {
  const T = THREE,
    m = (v) => v.map((q) => (Array.isArray(q) ? m(q) : q / 1000)),
    AZ = -0.52;
  function plan({ id, parts, OX, HY, HZ, SX, NY, EY, loose }) {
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
    const Z = [0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0];
    const lid = named('Крышка головки', 'Уплотнение крышки'),
      power = named('Жилы питания'),
      sense = all.filter((o) => o.userData.wire && 'loose' in o.userData),
      bolts = named('Винт преобразователя'),
      springs = named('Пружина винта'),
      puck = all.filter((o) => (o.userData.puck && !bolts.includes(o) && !springs.includes(o)) || o.name === 'Плата преобразователя'),
      nut = named('Гайка ввода', 'Уплотнение ввода'),
      gland = named('Кабельный ввод'),
      cable = named('Кабель'),
      head = named('Соединительная головка', 'Наклейка датчика', 'Наклейка преобразователя', 'Наклейка подбора', 'Табличка Ex', 'Заклёпка таблички', 'Пломба', 'Винт заземления', 'Винт земли внутри'),
      well = named('Защитная гильза'),
      sensor = named('Первичный преобразователь 0065', 'Удлинитель', 'Гайка удлинителя', 'Измерительная вставка', 'Изоляция датчика', 'Уплотнение датчика', 'Чувствительные элементы').concat(all.filter((o) => o.userData.wire && !('loose' in o.userData)));
    add('lid', 'Крышка головки', 'thread', lid, 'Отверните заводскую крышку против часовой стрелки. Во взрывоопасной зоне при включённом датчике крышку не снимают (12.5323.000.00 РЭ, с. 34).', {
      axis: Z, pivot: [OX, HY, HZ + 63], turns: 5, out: 17, move: [[0, 0, 70], to(lid, 118, 150, 60)], away: to(lid, 138, 142, 20), turn: face([0, -0.35, -1]),
    });
    add('power', 'Жилы питания', 'plug', power, 'Ослабьте винты «+» и «−», отсоедините жилы питания.', { axis: Z, needs: ['lid'], ride: true, on: (t) => loose('power', t > 0.5) });
    add('sense', 'Жилы датчика', 'plug', sense, 'Ослабьте винты 1–6, отсоедините жилы датчиков. Запишите, какая жила стояла на какой клемме.', { axis: Z, needs: ['lid'], ride: true, on: (t) => loose('sense', t > 0.5) });
    add('bolts', 'Винт преобразователя', 'screw', bolts, 'Выверните два монтажных винта из бобышек корпуса. Пружины удерживают их на «таблетке».', { axis: Z, turns: 5, out: 8, ride: true, needs: ['power', 'sense'] });
    add('puck', 'Преобразователь', 'lift', puck, 'Снимите «таблетку»: жилы датчика выходят через её центральный канал.', {
      needs: ['bolts'], also: [...bolts, ...springs], move: [[0, 0, 95], to(puck, 120, 60, 80)], away: to(puck, 138, 46, 20), turn: face([-0.25, 0.3, 1]),
    });
    add('nut', 'Гайка ввода', 'thread', nut, 'Отверните нажимную гайку кабельного ввода.', { axis: X, pivot: [OX + 90, EY, 0], turns: 4, out: 8, ride: true, needs: ['power'] });
    add('cable', 'Кабель', 'slide', cable, 'Вытяните кабель через ввод.', { needs: ['nut', 'puck'], also: [...nut, ...power], move: [[70, 0, 0]], away: to(cable, 175, -66, -30), ms: 1500 });
    add('gland', 'Кабельный ввод', 'thread', gland, 'Выверните кабельный ввод из корпуса.', { axis: X, pivot: [OX + 57, EY, 0], turns: 6, out: 20, needs: ['cable'], move: [[60, 0, 0]], away: to(gland, 110, -28, 40) });
    add('head', 'Соединительная головка', 'thread', head, 'Сверните корпус с датчика. Жилы остаются в датчике: их пропускают через ввод без рывка.', {
      axis: Y, pivot: [SX, NY, 0], turns: 4, out: 18, needs: ['puck', 'gland'], move: [[0, 90, 0], [to(head, -135, 0)[0], 90, to(head, -135, 0, 20)[2]]], away: to(head, -138, 132, 10), ms: 1700,
    });
    add('sensor', 'Первичный преобразователь 0065', 'thread', sensor, 'Выверните датчик с удлинителем из гильзы и поднимите вверх. Оболочку не гнуть. Гильза остаётся под давлением.', {
      axis: Y, pivot: [SX, NY - 96, 0], turns: 5, out: 18, needs: ['head'], also: sense, move: [[0, 220, 0], [to(sensor, -92, 0)[0], 220, to(sensor, -92, 0, 20)[2]]], away: to(sensor, -92, -58, 20), ms: 2100,
    });
    add('well', 'Защитная гильза', 'thread', well, 'Выверните гильзу. Только без избыточного давления и при остановленном оборудовании (12.5323.000.00 РЭ, п. 3.2.2).', {
      axis: Y, pivot: [SX, NY - 120, 0], turns: 5, out: 24, needs: ['sensor'], move: [[0, 130, 0]], away: to(well, 84, -70, 70), ms: 1700,
    });
    return {
      id, steps,
      source: 'РЭ 00809-0200-4728 ред. SF, §3.4.3, с. 65–66, обратный порядок. Кабельный ввод и гильза — условно',
      prep: 'снимите питание, во взрывоопасной зоне проверьте отсутствие напряжения. Для гильзы остановите и опорожните линию',
      scope: () => all.filter((o) => !o.userData.hidden),
    };
  }
  return { plan };
})();
