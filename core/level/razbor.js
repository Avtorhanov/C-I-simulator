/*
 * Планы разборки уровнемеров для core/dismantle.js. План получают сцены 5300 и ТЭКФЛЕКС, у коммуникаторов его нет.
 * 5300 — РЭ 00809-0100-4530 ред. GF: §4.9 (стопор и крышка клемм, кабель), §7.10 (гайка и головка целиком), §7.11.3 (зонд).
 * Условно: клеммный блок, индикатор, платы и разъём корпуса — РЭ внутрь головки не пускает.
 * ТЭКФЛЕКС — порядок условный: разборка электроники в РЭ не найдена, показан обычный двухкамерный корпус.
 * Числа — мм сцены, в план уходят метры. Головка ложится с одной стороны резервуара, мелкие детали и зонд — с другой.
 */
const LevelRazbor = (() => {
  const T = THREE,
    m = (v) => v.map((q) => (Array.isArray(q) ? m(q) : q / 1000));
  function stand(parts, az, side = 1, k = '') {
    const C = Math.cos(az), S = Math.sin(az),
      // Точка кадра: x вправо, y вверх, z к зрителю
      at = (x, y, z = 0) => [x * C + z * S, y, z * C - x * S],
      minus = (a, b) => a.map((v, i) => v - b[i]),
      all = parts.map((p) => p.obj).filter((o) => !o.userData.only || o.userData.only.includes(k)),
      row = new Map(parts.map((p) => [p.obj, p])),
      named = (...n) => all.filter((o) => n.includes(o.name)),
      // Середина собранной детали, мм
      mid = (list) => {
        const box = new T.Box3();
        for (const o of list) {
          const { base } = row.get(o),
            own = new T.Matrix4().compose(base.clone().setY(base.y + (o.userData.head ? o.userData.y || 0 : 0)), o.quaternion, o.scale),
            walk = (q, w) => {
              if (q.geometry) {
                q.geometry.computeBoundingBox();
                box.union(q.geometry.boundingBox.clone().applyMatrix4(w));
              }
              for (const c of q.children) walk(c, w.clone().multiply(c.matrix.compose(c.position, c.quaternion, c.scale)));
            };
          walk(o, own);
        }
        return box.getCenter(new T.Vector3()).toArray().map((v) => v * 1000);
      },
      // Поворот: нормаль n — к зрителю, u — вверх
      face = (n, u = [0, 1, 0]) => {
        const N = new T.Vector3(...n).normalize(), R = new T.Vector3(...u).cross(N).normalize(), U = N.clone().cross(R),
          from = new T.Matrix4().makeBasis(R, U, N), to = new T.Matrix4().makeBasis(new T.Vector3(C, 0, -S), new T.Vector3(0, 1, 0), new T.Vector3(S, 0, C));
        return new T.Euler().setFromRotationMatrix(to.multiply(from.transpose())).toArray().slice(0, 3);
      },
      steps = [],
      add = (id, name, kind, objs, text, o = {}) => {
        if (!objs.length) return;
        const s = { id, name, kind, objs, text, needs: [], ...o };
        for (const k of ['move', 'away', 'pivot']) if (s[k]) s[k] = m(s[k]);
        if (s.out) s.out /= 1000;
        steps.push(s);
      };
    return { at, minus, all, named, mid, face, steps, add, to: (list, x, y, z = 0) => minus(at(x * side, y, z), mid(list)), side, X: 155 };
  }
  const off = 'снимите питание, сбросьте давление и опорожните сосуд. Взрывонепроницаемую крышку под напряжением не открывать';

  function r5300({ parts, k, az, lift, K, Y, fN, bN, loose, id }) {
    const s = stand(parts, az, k === 'chamber' ? -1 : 1, k),
      { at, all, named, mid, face, add, to, side, X } = s,
      n = (v, d) => v.map((q) => q * d),
      up = (v) => [0, Math.cos(v), Math.sin(v)],
      TOPS = 330 + lift;
    // Путь через верх: от прибора вперёд или назад, над головкой, в столбец справа
    const over = (list, out, y) => ({ move: [out, to(list, 0, TOPS + 70, out[2] < 0 ? -40 : 90), to(list, X, TOPS + 30, 60)], away: to(list, X, y + lift) });
    const rear = named('Крышка клеммного отсека', 'Упоры крышки'), jam = named('Винт крышки'), wires = named('Жилы кабеля'), nut = named('Кабельный сальник'), cable = named('Кабель петли'),
      plug = named('Заглушка', 'Шестигранник заглушки'), bs = named('Винт клеммного блока'), block = named('Клеммный блок'),
      front = named('Крышка индикатора', 'Кольцо крышки', 'Стекло'), lcd = named('Индикатор', 'Шильдик'), tape = named('Шлейф индикатора'), harness = named('Жгут клеммного блока');
    add('jam', 'Винт крышки', 'screw', jam, 'Вверните стопорный винт в корпус: он освободит крышку клеммного отсека.', { axis: [1, 0, 0], turns: 3, out: 1.6, ride: true });
    add('rear', 'Крышка клеммного отсека', 'thread', rear, 'Отверните крышку против часовой стрелки, ключ за упоры.', { axis: bN, pivot: mid(rear), turns: 5, out: 18, needs: ['jam'], ...over(rear, n(bN, 70), 215), turn: face(bN, up(Math.atan2(bN[2], bN[1]) + Math.PI / 2)) });
    add('wires', 'Жилы кабеля', 'plug', wires, 'Ослабьте винты «+» и «−», отсоедините жилы.', { axis: bN, needs: ['rear'], ride: true, on: (t) => loose.wires(t) });
    add('gland', 'Кабельный сальник', 'thread', nut, 'Отверните сальник ввода.', { axis: [1, 0, 0], pivot: mid(nut), turns: 4, out: 7, ride: true, needs: ['wires'] });
    add('cable', 'Кабель петли', 'slide', cable, 'Вытяните кабель через ввод.', { needs: ['gland'], also: [...nut, ...wires], move: [[62, 0, 0], to(cable, 0, TOPS + 75, -30)], away: to(cable, -X, 350), on: (t) => loose.wires(1 + Math.min(1, t * 2.4)), ms: 1900 });
    add('bscrews', 'Винт клеммного блока', 'screw', bs, 'Ослабьте два винта клеммного блока.', { axis: bN, turns: 4, out: 3, ride: true, needs: ['rear'] });
    add('block', 'Клеммный блок', 'lift', block, 'Выньте клеммный блок из отсека.', { needs: ['bscrews', 'cable'], also: bs, ...over(block, n(bN, 60), 150), turn: face(bN, up(Math.atan2(bN[2], bN[1]) + Math.PI / 2)) });
    add('front', 'Крышка индикатора', 'thread', front, 'Отверните крышку индикатора вместе со стеклом.', { axis: fN, pivot: mid(front), turns: 5, out: 13, ...over(front, n(fN, 70), 345), turn: face(fN, up(Math.atan2(fN[2], fN[1]) - Math.PI / 2)) });
    add('pull', 'Индикатор', 'slide', lcd, 'Выдвиньте индикатор на себя. Его держит шлейф.', { move: n(fN, 22), ride: true, needs: ['front'], on: (t) => loose.tape(t) });
    add('tape', 'Шлейф индикатора', 'plug', tape, 'Снимите фишку шлейфа с платы.', { axis: fN, needs: ['pull'], ride: true, on: (t) => loose.tape(1 + t) });
    add('lcd', 'Индикатор', 'lift', lcd, 'Уберите индикатор.', { needs: ['tape'], ride: false, also: tape, ...over(lcd, n(fN, 80), 280), turn: face(fN, up(Math.atan2(fN[2], fN[1]) - Math.PI / 2)) });
    add('harness', 'Жгут клеммного блока', 'plug', harness, 'Снимите с платы фишку жгута клеммного блока.', { axis: fN, needs: ['lcd'], ride: true, on: (t) => loose.harness(t) });
    add('plug', 'Заглушка', 'thread', plug, 'Выверните заглушку свободного ввода шестигранным ключом.', { axis: [-1, 0, 0], pivot: mid(plug), turns: 5, out: 9, move: [-45, 30, 0], away: to(plug, -X + 42, 350) });

    // Головка снимается целиком, платы вынимают уже на столе
    const head = all.filter((o) => o.userData.head), gone = new Set([...jam, ...rear, ...wires, ...nut, ...cable, ...plug, ...bs, ...block, ...front, ...lcd, ...tape]),
      own = head.filter((o) => !gone.has(o)), hexes = named('Гайка'), H = [-X * side, -lift - 58],
      park = at(H[0], H[1]);
    add('nut', 'Гайка', 'thread', hexes, 'Отверните гайку, которая крепит головку к технологическому уплотнению. При сборке — не более 40 Н·м.', { axis: [0, 1, 0], pivot: [0, Y(84) + lift, 0], turns: 4, out: 5, ride: true });
    add('head', 'Нижняя чаша корпуса', 'lift', own.filter((o) => !hexes.includes(o)), 'Осторожно снимите головку вверх. Уплотнение из фланца не вынимать, вход закрыть заглушкой.',
      { needs: ['nut', 'cable'], also: hexes, move: [[0, 80, 0], [park[0], 80, park[2]]], away: park, ms: 1700 });
    const sc = named('Винт платы'), cpu = named('Плата обработки сигнала'), posts = named('Стойка плат'), rf = named('Плата СВЧ-модуля'),
      dome = named('Верхний корпус', 'Рёбра корпуса', 'Шейка индикатора', 'Шейка клеммного отсека', 'Табличка', 'Кабельный ввод', 'Перегородка отсеков', 'Проходные контакты', 'Жгут клеммного блока'),
      onHead = (list, x, y, z = 0) => to(list, x, y, z).map((v, i) => v - park[i]),
      down = (list, y) => ({ move: [[0, 34, 0], onHead(list, -X, 118, 95)], away: onHead(list, -X, y) });
    add('dome', 'Верхний корпус', 'lift', dome, 'Снимите верхний корпус с нижней чаши.', { needs: ['head', 'lcd', 'block', 'harness'], also: [...rear, ...block, ...front, ...lcd, ...plug, ...jam], away: [0, 72, 0] });
    add('cscrews', 'Винт платы', 'screw', sc, 'Отверните два винта платы обработки сигнала.', { axis: [0, 1, 0], turns: 4, out: 6, ride: true, needs: ['dome'] });
    add('cpu', 'Плата обработки сигнала', 'lift', cpu, 'Поднимите плату со стоек. Держите за края.', { needs: ['cscrews'], also: sc, ...down(cpu, -25), turn: face([0, 1, 0], [0, 0, -1]) });
    add('posts', 'Стойка плат', 'screw', posts, 'Выверните три стойки.', { axis: [0, 1, 0], turns: 5, out: 12, needs: ['cpu'], move: posts.map((o, i) => onHead([o], -X + (i - 1) * 14, 190, 75)), away: posts.map((o, i) => onHead([o], -X + (i - 1) * 14, 60, 60)) });
    add('rf', 'Плата СВЧ-модуля', 'lift', rf, 'Выньте плату СВЧ-модуля из экрана.', { needs: ['posts'], ...down(rf, -108), turn: face([0, 1, 0], [0, 0, -1]) });

    // Зонд
    const tops = named('Крепёж').filter((o) => o.userData.top), rope = k === 'rope', probe = all.filter((o) => o.userData.probe),
      seal = named('Изолятор зонда', 'Изолятор HTHP', ...(rope ? ['Шестигранник NPT', 'Резьба NPT', 'Технологическое уплотнение'] : ['Фланец с технологическим уплотнением', 'Фланец исполнения HTHP'])),
      gasket = named('Прокладка'), RISE = 318, side1 = at(X * side, 0), rest = [side1[0], -52, side1[2]], way = { move: [[0, RISE, 0], [side1[0], RISE, side1[2]]], away: rest, ms: 2200 };
    const nuts = (needs) => add('nuts', 'Крепёж', 'screw', tops, 'Отверните гайки фланца крест-накрест.', { axis: [0, 1, 0], turns: 5, out: 12, needs, away: tops.map((o) => { const c = mid([o]), q = 24 / Math.hypot(c[0], c[2]); return [c[0] * q, 6, c[2] * q]; }) });
    if (rope) {
      add('probe', 'Технологическое уплотнение', 'thread', [...seal, ...probe], 'Выверните уплотнение за шестигранник и поднимите зонд с грузом.', { axis: [0, 1, 0], pivot: [0, 100, 0], turns: 5, out: 34, needs: ['head'], ...way });
      nuts(['probe']);
      add('flange', 'Резьбовой фланец', 'lift', named('Резьбовой фланец'), 'Снимите резьбовой фланец.', { needs: ['nuts'], away: [0, 34, 0] });
    } else {
      nuts([]);
      add('probe', k === 'coax' ? 'Фланец исполнения HTHP' : 'Фланец с технологическим уплотнением', 'lift', [...seal, ...probe, ...(k === 'chamber' ? gasket : [])], 'Поднимите фланец вместе с зондом. Зонд не сгибать.', { needs: ['nuts', 'head'], ...way });
    }
    if (k !== 'chamber') add('gasket', 'Прокладка', 'lift', gasket, 'Снимите прокладку. При сборке ставят новую.', { needs: [rope ? 'flange' : 'probe'], away: [0, 14, 0] });
    return { id, steps: s.steps, source: 'РЭ 00809-0100-4530 ред. GF, с. 104–107, 219–223. Платы, индикатор и клеммный блок — условно', prep: off, scope: () => all.filter((o) => !/импульс/.test(o.name)) };
  }

  function tekflex({ parts, az, HY, loose, id }) {
    const s = stand(parts, az), { at, all, named, mid, face, add, to, X } = s, Z = [0, 0, 1], N = [0, 0, -1];
    const over = (list, z, y) => ({ move: [[0, 0, z], to(list, 0, 330, z < 0 ? -50 : 90), to(list, X, 330, 60)], away: to(list, X, y) });
    const rear = named('Крышка клемм'), wires = named('Жилы кабеля'), cable = named('Кабель петли'), nut = named('Гайка ввода').filter((o) => mid([o])[0] < 0), bs = named('Винт клеммного блока'), block = named('Клеммный блок'),
      front = named('Крышка со стеклом', 'Стекло', 'Кольцо'), lcd = named('Рамка индикатора', 'Шильдик', 'Кнопка индикатора'), sc = named('Винт платы'), board = named('Плата электроники'), tape = named('Шлейф индикатора'), coax = named('Коаксиальный кабель');
    add('rear', 'Крышка клемм', 'thread', rear, 'Отверните крышку клеммного отсека против часовой стрелки.', { axis: N, pivot: [0, HY, -45], turns: 5, out: 18, ...over(rear, -65, 165), turn: face(N) });
    add('wires', 'Жилы кабеля', 'plug', wires, 'Ослабьте винты «+» и «−», отсоедините жилы.', { axis: N, needs: ['rear'], ride: true, on: (t) => loose.wires(t) });
    add('gland', 'Гайка ввода', 'thread', nut, 'Отверните гайку кабельного ввода.', { axis: [-1, 0, 0], pivot: mid(nut), turns: 4, out: 7, ride: true, needs: ['wires'] });
    add('cable', 'Кабель петли', 'slide', cable, 'Вытяните кабель через ввод.', { needs: ['gland'], also: [...nut, ...wires], move: [[-62, 0, 0], to(cable, -X, 330)], away: to(cable, -X, 250), on: (t) => loose.wires(1 + Math.min(1, t * 2.4)), ms: 1900 });
    add('bscrews', 'Винт клеммного блока', 'screw', bs, 'Отверните два винта клеммного блока.', { axis: N, turns: 4, out: 4, ride: true, needs: ['rear'] });
    const low = (list, z, y) => ({ move: [[0, 0, z], to(list, -X, HY, z < 0 ? -60 : 90), to(list, -X, y, 60)], away: to(list, -X, y) });
    add('block', 'Клеммный блок', 'lift', block, 'Выньте клеммный блок.', { needs: ['bscrews', 'cable'], also: bs, ...low(block, -70, -108), turn: face(N) });
    add('front', 'Крышка со стеклом', 'thread', front, 'Отверните крышку со стеклом.', { axis: Z, pivot: [0, HY, 45], turns: 5, out: 18, ...over(front, 65, 325), turn: face(Z) });
    add('tape', 'Шлейф индикатора', 'plug', tape, 'Отстегните шлейф от индикатора.', { axis: Z, needs: ['front'], ride: true, on: (t) => loose.tape(t) });
    add('lcd', 'Рамка индикатора', 'lift', lcd, 'Снимите индикатор на себя: под ним плата.', { needs: ['tape'], ...over(lcd, 70, 245), turn: face(Z) });
    add('cscrews', 'Винт платы', 'screw', sc, 'Отверните два винта платы.', { axis: Z, turns: 4, out: 4, ride: true, needs: ['lcd'] });
    add('coax', 'Коаксиальный кабель', 'plug', coax, 'Отсоедините от платы кабель зонда.', { axis: Z, needs: ['lcd'], ride: true, on: (t) => loose.coax(t) });
    add('board', 'Плата электроники', 'lift', board, 'Выньте плату. Держите её за края.', { needs: ['cscrews', 'coax'], also: [...sc, ...tape], ...low(board, 70, -25), turn: face(Z) });
    const body = named('Корпус электроники', 'Стойка платы', 'Стойка клеммного блока', 'Проходные контакты', 'Кабельный ввод', 'Гайка ввода').filter((o) => !nut.includes(o)), park = at(-X, -58);
    add('head', 'Корпус электроники', 'thread', body, 'Сверните корпус с технологического адаптера.', { axis: [0, 1, 0], pivot: [0, HY, 0], turns: 3, out: 16, needs: ['cable', 'coax'], also: [...rear, ...block, ...front, ...lcd, ...board], move: [[0, 60, 0], [park[0], 60, park[2]]], away: park, ms: 1900 });
    const bolts = named('Крепёж'), side = at(X, 0), RISE = 318;
    add('nuts', 'Крепёж', 'screw', bolts, 'Отверните болты фланца крест-накрест.', { axis: [0, 1, 0], turns: 5, out: 12, away: bolts.map((o) => { const c = mid([o]), q = 26 / Math.hypot(c[0], c[2]); return [c[0] * q, 6, c[2] * q]; }) });
    add('probe', 'Фланец уровнемера', 'lift', named('Фланец уровнемера', 'Технологический адаптер', 'СВЧ-ввод', 'Изолятор СВЧ-ввода', 'СВЧ-разъём', 'Коаксиальный кабель', 'Изолятор зонда', 'Стержневой зонд', 'Гайка зонда', 'Центрирующий диск', 'Прокладка'), 'Поднимите фланец с зондом. Стержень не сгибать.', { needs: ['nuts', 'head'], move: [[0, RISE, 0], [side[0], RISE, side[2]]], away: [side[0], -52, side[2]], ms: 2200 });
    return { id, steps: s.steps, source: 'Порядок условный: описание разборки в РЭ не найдено', prep: off, scope: () => all.filter((o) => !/импульс/.test(o.name)) };
  }

  // Жилы и шлейфы: формы одного строения, между ними Dismantle.flex
  const shapes = (list) => list.map((tubes) => {
    const g = new T.Group();
    for (const [pts, r, mat, flat] of tubes) {
      const q = pts.map((p) => new T.Vector3(...p)), geo = new T.TubeGeometry(new T.CatmullRomCurve3(q, false, 'catmullrom', 0.4), 40, r, 8, false);
      if (flat) geo.scale(flat, 1, 1);
      g.add(new T.Mesh(geo, mat));
    }
    g.traverse((o) => (o.frustumCulled = false));
    return g;
  });
  // Плоский шлейф: янтарная плёнка, медные дорожки, синие усиленные концы. Ширина вдоль x, half — её половина, мм
  const tape = (pts, mats, half = 3.8) => {
    const r = 0.24, [film, copper, stiff] = mats, end = (a, b) => [a, a.map((v, i) => (v + b[i]) / 2), b];
    return [
      [pts, r, film, half / r],
      ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((k) => [pts.map(([x, ...q]) => [x + k * half, ...q]), 0.34, copper]),
      [end(pts[0], pts[1]), 0.5, stiff, (half + 0.3) / 0.5],
      [end(pts.at(-2), pts.at(-1)), 0.5, stiff, (half + 0.3) / 0.5],
    ];
  };
  const tapeMats = (M, wrap) => [{ color: 0xc9781c, roughness: 0.4 }, { color: 0x7a3d12, roughness: 0.35 }, { color: 0x1f5fb0, roughness: 0.5 }].map((o) => wrap(M.plastic(o)));
  return { stand, r5300, tekflex, tape, tapeMats, flex: (list) => (window.Dismantle?.flex ? Dismantle.flex(shapes(list)) : { obj: shapes([list[0]])[0], set() {} }) };
})();
