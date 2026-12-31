/*
Сцена волноводного уровнемера 5300 для HartView.
Размеры головки — габаритные чертежи РЭ 00809-0107-4530, рис. A-14, A-16, A-22, A-23: 180 × 133 × 188,5 мм,
257,5 мм до привалочной плоскости, 397,5 мм у исполнения HTHP. Состав — рис. 2-3, 4-1, 4-11, 6-1, 7-26.
Головка показана в масштабе K, резервуар сжат: 3 м = 300 мм сцены. Платы, их число и разводка в РЭ не показаны: условные.
Логотипа, названия и адреса изготовителя на крышке нет намеренно.
*/
const Level5300 = (() => {
  const BOT = -200,
    SCALE = 100,
    TOP = BOT + 300,
    K = 0.7,
    LIFT = 140 * K, // удлинённая шейка HTHP
    AZ = -0.78; // общий вид: индикатор справа, крышка клемм слева
  const N = 2.5; // показатель суперэллипса: корпус между овалом и прямоугольником
  // Сечения корпуса: [высота над привалочной плоскостью, полуширина, назад, вперёд], мм прибора
  const bowl = [[111, 24, -24, 24], [113.5, 37, -40, 41], [120, 49, -55, 58], [131, 58, -68, 73], [144, 63, -77, 82], [157, 66, -82, 86.5]],
    dome = [[158, 66, -82, 86.5], [166, 65.5, -82, 83], [178, 63, -80, 76], [192, 58.5, -76, 64], [206, 52, -70, 49], [220, 44, -62, 32], [231, 35, -54, 16], [238, 22, -44, 0], [240, 8, -31, -13]];
  const smooth = (rows, k = 5) => {
    const out = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const p = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(rows.length - 1, i + 2)]];
      for (let j = 0; j < k; j++) {
        const t = j / k;
        out.push(p[0].map((_, q) => {
          const [a, b, c, d] = p.map((r) => r[q]);
          return q ? 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) : b + (c - b) * t;
        }));
      }
    }
    return [...out, rows.at(-1)];
  };
  const pw = (v) => Math.sign(v) * Math.abs(v) ** (2 / N);
  function build(c) {
    const { T, M, G, mm, add, disc, box, lathe, mount, kit, textPlate, ownCut, parts, cam, canvas, group } = c,
      still = matchMedia('(prefers-reduced-motion:reduce)');
    const cut = ownCut([new T.Plane(new T.Vector3(1, 0, 0), 1e5)]);
    const own = (m) => cut.wrap(m);
    // Материалы головки режутся своей плоскостью x = 0: виден весь продольный разрез
    const blue = own(M.paint({ color: 0x4681ad, roughness: 0.45 })),
      navy = own(M.paint({ color: 0x1c3a52, roughness: 0.42 })),
      bezel = own(M.paint({ color: 0xc9d0d4, roughness: 0.3 })),
      zinc = own(M.stainless()),
      hShield = own(M.aluminium()),
      hBlack = own(M.rubber()),
      hPtfe = own(M.ceramic()),
      steel = M.stainless(),
      dark = M.steelDark(),
      black = M.rubber(),
      ptfe = M.ceramic(),
      gold = M.brass(),
      gloss = M.plastic({ color: 0x23282c });
    gold.clippingPlanes = gloss.clippingPlanes = null;
    const Y = (v) => TOP + v * K,
      up = (y) => [0, y, 0],
      scope = (tag, fn) => {
        const from = parts().length;
        fn();
        for (const p of parts().slice(from)) Object.assign(p.obj.userData, tag);
      };
    const only = (list, fn) => scope({ only: list.split(' ') }, fn);
    // Деталь вращения вдоль произвольной оси: профиль [радиус, высота] в мм прибора
    function along(name, m, v, z, tilt, pts, off, seg = 64) {
      const o = add(name, G.lathe(pts.map(([r, h]) => [mm(r * K), mm(h * K)]), seg), m, [0, Y(v), z * K], 'y', off, true);
      o.rotation.x = tilt;
      return o;
    }
    // Литая оболочка по сечениям: наружная и внутренняя поверхность, замкнутая по кромкам
    function cast(name, m, rows, wall, off, closed) {
      const R = 72,
        list = smooth(rows),
        pos = [], uv = [], idx = [];
      const ring = ([v, x, a, b], t) => {
        const from = pos.length / 3;
        for (let j = 0; j <= R; j++) {
          const w = (j / R) * Math.PI * 2;
          pos.push(mm(pw(Math.cos(w)) * Math.max(1, x - t) * K), mm((v - (closed && t ? Math.min(t, 238 - t - v > 0 ? 0 : t) : 0)) * K), mm(((a + b) / 2 + pw(Math.sin(w)) * Math.max(1, (b - a) / 2 - t)) * K));
          uv.push(j / R, v / 100);
        }
        return from;
      };
      const band = (p, q) => {
        for (let j = 0; j < R; j++) idx.push(p + j, q + j, p + j + 1, p + j + 1, q + j, q + j + 1);
      };
      const skin = (t, flip) => {
        const rings = list.map((r) => ring(r, t));
        rings.slice(1).forEach((q, i) => (flip ? band(q, rings[i]) : band(rings[i], q)));
      };
      skin(0, false);
      skin(wall, true);
      band(ring(list[0], wall), ring(list[0], 0));
      band(ring(list.at(-1), 0), ring(list.at(-1), wall));
      if (closed) {
        const [v, , a, b] = list.at(-1);
        for (const [t, flip] of [[0, false], [wall, true]]) {
          const p = ring(list.at(-1), t),
            mid = pos.length / 3;
          pos.push(0, mm((v - t) * K), mm(((a + b) / 2) * K));
          uv.push(0, 0);
          for (let j = 0; j < R; j++) flip ? idx.push(p + j + 1, p + j, mid) : idx.push(p + j, p + j + 1, mid);
        }
      }
      // Знак объёма задаёт сторону обхода: лицевая сторона всегда наружу
      let vol = 0;
      for (let i = 0; i < idx.length; i += 3) {
        const [p, q, r] = [idx[i], idx[i + 1], idx[i + 2]].map((n) => new T.Vector3(pos[n * 3], pos[n * 3 + 1] - mm(Y(0) - TOP), pos[n * 3 + 2]));
        vol += p.dot(q.cross(r));
      }
      if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return add(name, g, m, [0, TOP, 0], 'y', off, true);
    }
    // Точка на боковой поверхности корпуса
    function side(rows, v, z) {
      let i = rows.findIndex((r) => r[0] >= v);
      i = Math.max(1, i);
      const t = (v - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]),
        [, x, a, b] = rows[i].map((q, n) => rows[i - 1][n] + (q - rows[i - 1][n]) * t),
        u = Math.min(0.999, Math.abs((z - (a + b) / 2) / ((b - a) / 2)));
      return x * (1 - u ** N) ** (1 / N);
    }
    const line = (name, m, pts, r, off, seg = 40) =>
      add(name, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, v, z]) => new T.Vector3(mm(x * K), mm(v * K), mm(z * K)))), seg, mm(r * K), 8, false), m, [0, TOP, 0], 'y', off, true);

    // ───────── Резервуар и камера с вырезом к наблюдателю
    const shellM = M.stainless({ color: [0.6, 0.66, 0.71], roughness: 0.34 }),
      cutM = new T.MeshBasicMaterial({ color: new T.Color(MachineKit.WALL).multiplyScalar(0.86), toneMapped: false, side: T.DoubleSide });
    shellM.side = T.DoubleSide;
    const from = AZ + 1.16,
      len = Math.PI * 2 - 2.32;
    const { FACE, tank, chamber, fill, pipe, inlets, stem } = LevelTank,
      toScene = (p) => p.map(([r, y]) => [r, BOT + y]),
      round = tank(25, 28);
    function vessel(name, wall) {
      add(name, G.lathe(wall.map(([x, y]) => [mm(x), mm(y)]), 72, { phi0: from, phiLen: len }), shellM, [0, 0, 0], 'y', up(0), true);
      const face = new T.Shape(wall.map(([x, y]) => new T.Vector2(mm(x), mm(y))));
      for (const a of [from, from + len]) add('Срез стенки', new T.ShapeGeometry(face), cutM, [0, 0, 0], 'y', up(0), true).rotation.y = a - Math.PI / 2;
    }
    const flange = (name, y, r, h, ri, off) => disc(name, steel, [0, y, 0], r, h, 'y', off, false, ri);
    function studs(y, r, n, top, bot, off) {
      const nut = new T.CylinderGeometry(mm(4.6), mm(4.6), mm(5), 6),
        bar = new T.CylinderGeometry(mm(2.4), mm(2.4), mm(top - bot), 16);
      for (let j = 0; j < n; j++) {
        const a = ((j + 0.5) * Math.PI * 2) / n,
          x = r * Math.sin(a), z = r * Math.cos(a);
        add('Крепёж', bar, dark, [x, y + (top + bot) / 2, z], 'y', off);
        for (const h of [top - 4.5, bot + 4.5]) add('Крепёж', nut, steel, [x, y + h, z], 'y', off).userData.top = y === TOP && h > 0;
      }
    }
    let beam;
    // Вентили камеры: dir — вдоль отводов, face — ось шпинделя, к наблюдателю
    const dir = new T.Vector3(Math.cos(AZ), 0, -Math.sin(AZ)),
      face = new T.Vector3(Math.sin(AZ), 0, Math.cos(AZ)),
      Y1 = new T.Vector3(0, 1, 0),
      byPipe = new T.Quaternion().setFromUnitVectors(Y1, dir),
      byStem = new T.Quaternion().setFromUnitVectors(Y1, face),
      castM = M.steelDark({ roughness: 0.55 }),
      bright = M.steel(),
      wheelM = M.paint({ color: 0xb8432f, roughness: 0.45 }),
      holeM = new T.MeshBasicMaterial({ color: 0x0b1116, side: T.DoubleSide }),
      spindles = [];
    only('rod rope coax', () => {
      vessel('Резервуар', toScene(round.wall));
      for (const a of [2.2, 4, 5.8]) {
        const x = 78 * Math.sin(a), z = 78 * Math.cos(a);
        disc('Опора резервуара', dark, [x, BOT - 32, z], 6, 40, 'y');
        disc('Пята опоры', dark, [x, BOT - 53, z], 12, 4, 'y');
      }
      {
        const h = FACE - 11 - round.lip;
        disc('Патрубок', steel, [0, TOP - 11 - h / 2, 0], 29, h, 'y', up(0), false, 25);
      }
      beam = box('Выступ патрубка', dark, [18, TOP - 45, 0], 16, 9, 22, 1.5, up(0));
    });
    only('chamber', () => {
      vessel('Выносная камера', toScene(chamber.wall));
      flange('Нижний фланец камеры', BOT - 9, 54, 11, 0, up(0));
      flange('Нижний фланец камеры', BOT + 3, 54, 11, 22, up(0));
      studs(BOT - 3, 43, 8, 21, -21, up(0));
      // Вводы 0,3 и 2,5 м: верхний ровно в 500 мм от фланца. На каждом отсечной вентиль и отвод к ёмкости
      for (const [k, name] of [['low', 'Нижний ввод камеры'], ['up', 'Верхний ввод камеры']]) {
        const y = BOT + inlets[k],
          out = [dir.x * 30, 0, dir.z * 30],
          open = [out[0] + face.x * 26, 0, out[2] + face.z * 26];
        // d — вдоль отвода, w — к наблюдателю; n = поворот детали: вдоль отвода или вдоль шпинделя
        const put = (n, g, m, d, w = 0, turn = byPipe, off = up(0), v = 0) => {
          const o = add(n, g, m, [dir.x * d + face.x * w, y + v, dir.z * d + face.z * w], 'y', off, true);
          o.quaternion.copy(turn);
          o.userData.valve = k;
          return o;
        };
        const ring = (r, h, ri) => G.disc(mm(r), mm(h), mm(0.5), 48, mm(ri)),
          rod = new T.CylinderGeometry(mm(3), mm(3), mm(30), 6),
          bolt = (d, off) => {
            for (let j = 0; j < 8; j++) {
              const a = ((j + 0.5) * Math.PI) / 4;
              put('Крепёж', rod, dark, d, 22.5 * Math.cos(a), byPipe, off, 22.5 * Math.sin(a));
            }
          };
        put(name, ring(12, 34, inlets.r), steel, 41);
        put(name, ring(29, 8, inlets.r), steel, 60);
        bolt(64.7, up(0));
        // Проход в стенке камеры: тёмный круг, изогнутый по её радиусу
        const hole = new T.CircleGeometry(inlets.r, 40),
          q = hole.attributes.position;
        for (let j = 0; j < q.count; j++) {
          const a = q.getX(j) / 21.8;
          q.setXYZ(j, mm(21.8 * Math.cos(a)), mm(q.getY(j)), mm(21.8 * Math.sin(a)));
        }
        const h = add('Проход ввода', hole, holeM, [0, y, 0]);
        h.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir);
        // Вентиль: корпус, крышка с сальником, шпиндель с затвором и маховик
        const V = 'Отсечной вентиль', g = inlets.gate;
        put(V, ring(29, 8, inlets.r), castM, 69.5, 0, byPipe, out);
        put(V, ring(29, 8, inlets.r), castM, 2 * g - 69.5, 0, byPipe, out);
        put(V, G.lathe([[inlets.r, -15], [14, -15], [17.5, -8], [17.5, 8], [14, 15], [inlets.r, 15]].map(([r, h]) => [mm(r), mm(h)]), 48), castM, g, 0, byPipe, out);
        put(V, ring(13, 14, 10.5), castM, g, 20, byStem, out);
        put(V, ring(19, 7, 3), castM, g, 30, byStem, out);
        put('Сальник вентиля', ring(7, 9, 3), steel, g, 38, byStem, out);
        const lug = new T.CylinderGeometry(mm(2.4), mm(2.4), mm(11), 6);
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3;
          put('Крепёж', lug, dark, g + 15.2 * Math.sin(a), 30, byStem, out, 15.2 * Math.cos(a));
        }
        put('Отвод к ёмкости', ring(29, 8, inlets.r), steel, 2 * g - 60, 0, byPipe, out);
        put('Отвод к ёмкости', ring(12, inlets.end - 2 * g + 64, inlets.r), steel, (inlets.end + 2 * g - 64) / 2, 0, byPipe, out);
        bolt(2 * g - 64.7, out);
        const from = parts().length;
        put('Затвор вентиля', ring(9.4, 6, 0), steel, g).userData.outer = false;
        put('Шпиндель вентиля', new T.CylinderGeometry(mm(2.6), mm(2.6), mm(47), 20), bright, g, 29.5, byStem, open).userData.outer = false;
        const rim = new T.TorusGeometry(mm(17), mm(2.1), 14, 56).rotateX(Math.PI / 2);
        const move = [put('Маховик', rim, wheelM, g, 48, byStem, open), put('Маховик', ring(5, 7, 0), wheelM, g, 48, byStem, open)];
        for (const a of [0, Math.PI / 2]) move.push(put('Маховик', G.rbox(mm(33), mm(2.6), mm(4), mm(0.8), 2).rotateY(a), wheelM, g, 48, byStem, open));
        move.push(put('Маховик', new T.CylinderGeometry(mm(3.4), mm(3.4), mm(4), 6), steel, g, 53, byStem, open));
        for (const o of move) o.userData.outer = false;
        spindles.push({ k, was: -1, list: parts().slice(from).map((p) => ({ p, at: p.base.clone(), turn: p.obj.quaternion.clone(), spin: p.obj.name !== 'Затвор вентиля' })) });
      }
    });
    disc('Ответный фланец', steel, [0, TOP - 6, 0], 54, 11, 'y', up(0), false, 25);
    // ───────── Продукт
    const liquidM = new T.MeshStandardMaterial({ color: 0x2f8fe0, transparent: true, opacity: 0.6, roughness: 0.12, metalness: 0, depthWrite: false }),
      topM = new T.MeshStandardMaterial({ color: 0x9bd4ff, transparent: true, opacity: 0.75, roughness: 0.08, side: T.DoubleSide }),
      product = LevelParts.product(c, liquidM, topM),
      feed = [0, 1, 2, 3].map(() => add('Продукт', new T.BufferGeometry(), liquidM, [0, 0, 0]));

    // ───────── Присоединение
    const seal = up(34);
    disc('Прокладка', black, [0, TOP - 0.2, 0], 36, 1.4, 'y', up(12), false, 12);
    only('rod chamber', () => {
      lathe('Фланец с технологическим уплотнением', steel, [0, TOP, 0], [[5, 0.7], [54, 0.7], [54, 12.6], [24, 12.6], [16.5, 21], [16.5, 48], [14.5, 48], [14.5, 57], [8, 57], [8, 20], [5, 16]], seal, true);
      studs(TOP, 43, 8, 21, -20, up(20));
    });
    only('rope', () => {
      flange('Резьбовой фланец', TOP + 6.5, 54, 11.5, 17, up(16));
      studs(TOP, 43, 8, 21, -20, up(20));
      disc('Шестигранник NPT', steel, [0, TOP + 24, 0], 24, 13, 'y', seal, true, 8, 6);
      const pts = [[8, -10], [15.5, -10]];
      for (let j = 0; j < 15; j++) pts.push([17 + j * 0.05, -8.6 + j * 1.7], [15.6 + j * 0.05, -7.8 + j * 1.7]);
      lathe('Резьба NPT', steel, [0, TOP, 0], [...pts, [15, 18], [8, 18]], seal, true);
      lathe('Технологическое уплотнение', steel, [0, TOP, 0], [[8, 30], [16.5, 30], [16.5, 48], [14.5, 48], [14.5, 57], [8, 57]], seal, true);
    });
    only('coax', () => {
      lathe('Фланец исполнения HTHP', steel, [0, TOP, 0], [[7, 0.7], [54, 0.7], [54, 12.6], [21, 12.6], [21, 48 + LIFT - 26], [16.5, 48 + LIFT - 20], [16.5, 48 + LIFT], [14.5, 48 + LIFT], [14.5, 57 + LIFT], [8, 57 + LIFT], [8, 20], [7, 16]], seal, true);
      studs(TOP, 43, 8, 21, -20, up(20));
      disc('Изолятор HTHP', ptfe, [0, TOP + 18 + LIFT / 2, 0], 8, LIFT - 4, 'y', seal, true, 2.6);
    });
    disc('Изолятор зонда', ptfe, [0, TOP + 8, 0], 8, 20, 'y', seal, false, 2.6);
    // ───────── Зонды
    const rodOff = up(-22),
      probe = [];
    scope({ probe: true }, () => {
      only('rod chamber', () => {
        disc('Ввод зонда', steel, [0, TOP - 7, 0], 4.6, 13, 'y', rodOff);
        disc('Муфта зонда', steel, [0, TOP - 17, 0], 4, 7, 'y', rodOff);
        disc('Жёсткий одинарный зонд', steel, [0, TOP - 145, 0], 2.8, 290, 'y', rodOff);
      });
      only('chamber', () => {
        // Диск 3″ с вырезами, рис. 3-27: кольцо, ступица и четыре спицы
        disc('Центрирующий диск', steel, [0, BOT + 16, 0], 20, 2.4, 'y', rodOff, false, 17);
        disc('Центрирующий диск', steel, [0, BOT + 16, 0], 6, 5, 'y', rodOff);
        for (const a of [0, Math.PI / 2]) box('Центрирующий диск', steel, [0, BOT + 16, 0], 36, 2, 3.6, 0.3, rodOff).rotation.y = a;
      });
      only('rope', () => {
        disc('Ввод зонда', steel, [0, TOP - 16, 0], 3.6, 26, 'y', rodOff);
        // Трос Ø4: четыре пряди
        const y0 = TOP - 26, y1 = BOT + 42;
        for (let s = 0; s < 4; s++) {
          const line = [];
          for (let j = 0; j <= 220; j++) {
            const t = j / 220, w = t * 38 * Math.PI + (s * Math.PI) / 2;
            line.push(new T.Vector3(mm(0.95 * Math.cos(w)), mm(y0 + (y1 - y0) * t), mm(0.95 * Math.sin(w))));
          }
          add('Гибкий одинарный зонд', new T.TubeGeometry(new T.CatmullRomCurve3(line), 440, mm(0.85), 5, false), steel, [0, 0, 0], 'y', rodOff);
        }
        lathe('Груз', steel, [0, BOT + 10, 0], [[0, 0], [7.2, 0], [7.8, 0.8], [7.8, 26], [3, 32], [0, 32]], rodOff);
        for (const y of [30, 25]) disc('Винт груза', dark, [-7.6, BOT + y, 0], 1.5, 1.4, 'x', rodOff);
      });
      only('coax', () => {
        disc('Внутренний стержень', steel, [0, TOP - 145, 0], 2.8, 290, 'y', rodOff);
        const holeR = 2.2,
          tube = disc('Труба коаксиального зонда', steel, [0, TOP - 146, 0], 10, 288, 'y', rodOff, false, 8.4);
        tube.userData.outer = true;
        disc('Муфта трубы', steel, [0, TOP - 10, 0], 11.5, 18, 'y', rodOff, false, 9);
        // Отверстия выравнивают уровень внутри трубы
        
        for (let j = 0; j < 9; j++)
          for (const a of [AZ + 0.25, AZ + 0.25 + Math.PI]) {
            const o = add('Отверстия трубы', new T.CylinderGeometry(mm(holeR), mm(holeR), mm(0.7), 24), holeM, [9.95 * Math.sin(a), TOP - 38 - j * 28, 9.95 * Math.cos(a)], 'y', rodOff, true);
            o.rotation.set(Math.PI / 2, 0, -a, 'YXZ');
            o.rotation.set(Math.PI / 2, a, 0, 'YXZ');
          }
        for (const y of [60, 150, 240]) disc('Распорка', ptfe, [0, TOP - y, 0], 8.3, 3, 'y', rodOff, false, 2.9);
      });
    });
    // ───────── Импульс и отражение
    const ringM = (color) => new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, toneMapped: false }),
      pulse = add('Зондирующий импульс', new T.TorusGeometry(mm(15), mm(2.2), 12, 40), ringM(0xffb03a), [0, 0, 0], 'z'),
      echo = add('Отражённый импульс', new T.TorusGeometry(mm(12.5), mm(1.8), 12, 40), ringM(0x4affd5), [0, 0, 0], 'z');

    // ───────── Головка
    const oNut = up(52),
      oBowl = up(74),
      oRadar = up(112),
      oDome = up(158),
      F = 0.75, // наклон крышки индикатора от вертикали, рад
      B = -0.955, // крышка клемм
      fN = [0, Math.cos(F), Math.sin(F)],
      bN = [0, Math.cos(B), Math.sin(B)],
      push = (o, n, d) => o.map((q, i) => q + n[i] * d),
      oFront = push(oDome, fN, 74),
      oLcd = push(oDome, fN, 44),
      oRear = push(oDome, bN, 78),
      oTerm = push(oDome, bN, 40),
      fAt = (d, x = 0, h = 0) => [x * K, Y(210 + fN[1] * d + fN[2] * h), (56 + fN[2] * d - fN[1] * h) * K],
      bAt = (d) => [0, Y(219 + bN[1] * d), (-66 + bN[2] * d) * K];
    let lcd, tape, wires, harness;
    const hold = (m) => c.whole(m), pinM = hold(M.brass()), sealM = hold(M.ceramic()), capM = hold(M.plastic({ color: 0xd8d3c2 }));
    scope({ head: true }, () => {
      disc('Гайка', zinc, [0, Y(84), 0], 20.5, 14, 'y', oNut, true, 14.6, 6);
      disc('Горловина', navy, [0, Y(103), 0], 16.5, 13.5, 'y', oBowl, true, 9);
      cast('Нижняя чаша корпуса', navy, bowl, 4, oBowl, false);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6, r = 31;
        const o = box('Рёбра чаши', navy, [r * K * Math.sin(a), Y(113), r * K * Math.cos(a)], 1.6, 13, 11, 0.5, oBowl, true);
        o.rotation.y = a;
      }
      // Проёмы отсеков: видны, когда сняты индикатор или крышка клемм. Ось, начало оси и радиус — в осях детали, м
      const bore = [[210, 56, fN, 37], [219, -66, bN, 41]].map(([v, z, n, r]) => ({ o: new T.Vector3(0, mm(v * K), mm(z * K)), n: new T.Vector3(...n), r: mm(r * K), d: mm(-52 * K) })),
        inBore = (p) => bore.some((q) => { const w = p.clone().sub(q.o), d = w.dot(q.n); return d > q.d && w.addScaledVector(q.n, -d).length() < q.r; }),
        holed = own(M.paint({ color: 0x4681ad, roughness: 0.45 })),
        patch = holed.onBeforeCompile;
      holed.onBeforeCompile = (sh, gl) => {
        patch?.(sh, gl);
        const f = (v) => v.toFixed(6), vec = (v) => `vec3(${v.toArray().map(f)})`;
        sh.vertexShader = 'varying vec3 vBore;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBore=position;');
        sh.fragmentShader = 'varying vec3 vBore;\n' + sh.fragmentShader.replace(/void main\(\)\s*\{/, (s) => s + bore.map((q) => `{vec3 w=vBore-${vec(q.o)};float d=dot(w,${vec(q.n)});if(d>${f(q.d)}&&length(w-d*${vec(q.n)})<${f(q.r)})discard;}`).join(''));
      };
      holed.customProgramCacheKey = () => 'dome5300';
      const roof = cast('Верхний корпус', holed, dome, 4, oDome, true);
      roof.raycast = function (ray, hits) {
        const list = [];
        T.Mesh.prototype.raycast.call(this, ray, list);
        for (const h of list) if (!inBore(this.worldToLocal(h.point.clone()))) hits.push(h);
      };
      // Поясок разъёма
      cast('Поясок корпуса', navy, [[155.5, 67.2, -83.2, 87.7], [157.5, 67.8, -83.8, 88.3], [159.5, 67.2, -83.2, 87.7]], 3, oBowl, false);
      // Рёбра на боках: от крышки индикатора вниз и назад к кабельному вводу, как на рис. 7-26
      for (const s of [-1, 1])
        for (let j = 0; j < 4; j++) {
          const t = j / 3,
            knots = [[8 + 48 * t, 222 - 34 * t], [-12 + 36 * t, 190 - 26 * t], [-20 + 30 * t, 184 - 21.5 * t], [-36, 184 - 21.5 * t]],
            pts = [];
          for (let q = 0; q < 3; q++)
            for (let e = 0; e < (q === 1 ? 3 : 8) + (q === 2); e++) {
              const u = e / (q === 1 ? 3 : 8),
                z = knots[q][0] + (knots[q + 1][0] - knots[q][0]) * u,
                v = knots[q][1] + (knots[q + 1][1] - knots[q][1]) * u;
              pts.push([s * (side(dome, v, z) + 0.3), v, z]);
            }
          line('Рёбра корпуса', blue, pts, 1.7, oDome, 70);
        }
      // Крышка индикатора: посадочная шейка, кольцо, стекло
      along('Шейка индикатора', blue, 210, 56, F, [[34, -40], [41, -40], [41, -9], [34, -9]], oDome);
      along('Крышка индикатора', blue, 210, 56, F, [[33, -12], [43, -12], [44, -10], [44, 1], [42.5, 4.5], [38.7, 4.5], [38.7, -2], [33, -2]], oFront);
      along('Кольцо крышки', bezel, 210, 56, F, [[30, 0.6], [31, -0.4], [38.5, 1.6], [38.5, 3.4], [31, 3.6], [30, 2.6]], oFront);
      const glass = add('Стекло', G.disc(mm(30 * K), mm(1.6), mm(0.2), 48, 0), M.glass({ transmission: 0, opacity: 0.13 }), fAt(2), 'y', oFront, true);
      glass.rotation.x = F;
      // Индикатор: чёрная рамка, две строки, светлые поля
      const plate = (n, m, d, r, h, off) => {
        const o = add(n, G.disc(mm(r * K), mm(h * K), mm(0.2), 48, 0), m, fAt(d), 'y', off);
        o.rotation.x = F;
        return o;
      };
      plate('Индикатор', gloss, -8, 31, 8, oLcd);
      const tilt = (F - Math.PI / 2);
      const field = M.plastic({ color: 0xaeb6b8 });
      field.clippingPlanes = null;
      for (const h of [-19.5, 19.5]) box('Индикатор', field, fAt(-3.8, 0, h), 26, 8, 0.6, 0.2, oLcd).rotation.x = tilt;
      lcd = textPlate(fAt(-3.4), 41 * K, 25 * K, oLcd, true);
      parts().at(-1).obj.rotation.x = tilt;
      along('Табличка', bezel, 219, -66, B, [[44, -40], [45.3, -40], [45.3, -25], [44, -25]], oDome);
      // Крышка клеммного отсека с упорами под ключ
      along('Шейка клеммного отсека', blue, 219, -66, B, [[38, -46], [44.5, -46], [44.5, -20], [38, -20]], oDome);
      along('Крышка клеммного отсека', blue, 219, -66, B, [[0, 0], [36, 0], [44, -3], [46, -7], [46, -23], [39, -23], [39, -7], [0, -5]], oRear);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4,
          q = new T.Vector3(45.5 * Math.sin(a), -12, 45.5 * Math.cos(a)).applyAxisAngle(new T.Vector3(1, 0, 0), B),
          o = box('Упоры крышки', blue, [q.x * K, Y(219 + q.y), (-66 + q.z) * K], 17 * K, 21 * K, 6 * K, 1.4, oRear, true);
        o.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), B).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a));
      }
      // Вводы ½″ NPT: с ближней стороны металлическая заглушка, с дальней кабель
      for (const s of [-1, 1]) {
        disc('Кабельный ввод', blue, [s * 61 * K, Y(175), -50 * K], 16.5 * K, 25 * K, 'x', oDome, true, 10 * K);
        if (s < 0) {
          disc('Заглушка', zinc, [s * 72 * K, Y(175), -50 * K], 11.5 * K, 9 * K, 'x', push(oDome, [s, 0, 0], 26), true, 5 * K);
          disc('Шестигранник заглушки', hBlack, [s * 71 * K, Y(175), -50 * K], 5.2 * K, 5 * K, 'x', push(oDome, [s, 0, 0], 26), true, 0, 6);
        } else {
          const o = push(oDome, [s, 0, 0], 30);
          disc('Кабельный сальник', zinc, [82 * K, Y(175), -50 * K], 13 * K, 18 * K, 'x', o, true, 5 * K, 6);
          disc('Кабельный сальник', zinc, [95 * K, Y(175), -50 * K], 10 * K, 9 * K, 'x', o, true, 5 * K);
          // Конденсационная петля ниже ввода
          line('Кабель петли', black, [[98, 175, -50], [112, 172, -50], [122, 150, -52], [130, 132, -56], [141, 138, -60], [146, 168, -64], [148, 215, -68]], 4.2, o, 60);
        }
      }
      disc('Наружный винт заземления', zinc, [-(side(bowl, 131, 34) + 1.5) * K, Y(131), 34 * K], 5 * K, 7 * K, 'x', oBowl, true, 0, 6);
      disc('Винт крышки', zinc, [-63 * K, Y(196), -30 * K], 2.6 * K, 5 * K, 'x', oDome, true);
      // ───────── Внутри. Состав по РЭ, компоновка плат условная
      const board = (o) => MachineKit.board({ px: 20, traces: 90, ...o });
      const lay = (g, v, off, turn) => mount(g, [0, Y(v), 2 * K], off, turn);
      along('Экран СВЧ-модуля', hShield, 124, 0, 0, [[0, 0], [37, 0], [40, 3], [40, 17], [38, 17], [38, 4], [0, 2]], oRadar);
      const rf = board({ r: 36, seed: 53, color: 'blue', name: 'Плата СВЧ-модуля' });
      rf.box(0, 0, 17, 13, 3.4, 0xc9ced1, { metal: true })
        .soic(-20, 2, { n: 8, label: ['ГЕН.', 'ИМП.'] })
        .soic(19, 8, { n: 8, label: ['СТРОБ', 'TDR'] })
        .crystal(17, -10, { label: 'КВАРЦ' })
        .soic(-11, -19, { n: 8, label: 'УСИЛ' })
        .box(6, -24, 14, 5, 5.4, 0x1b1f22)
        .box(6, -24, 12.6, 3.8, 5.6, 0xe9e4d2, { z: 6.1 }) // межплатный разъём
        .fill(20);
      lay(rf.build(), 143, oRadar, [-Math.PI / 2, 0, 0]);
      const cpu = board({ r: 38, seed: 67, name: 'Плата обработки сигнала', traces: 120 });
      cpu.qfp(-9, 7, { size: 12, n: 14, label: ['MCU', '32 бит'] })
        .soic(13, 10, { n: 16, h: 6, label: ['HART', 'МОДЕМ'] })
        .soic(16, -4, { n: 8, label: ['ЦАП', '4–20'] })
        .soic(-19, -11, { n: 8, label: 'EEPROM' })
        .soic(-2, -14, { n: 8, label: ['АЦП', 'ЭХО'] })
        .crystal(-20, 21, { label: 'КВАРЦ' })
        .elcap(26, -14, { r: 3.6, h: 8, label: '47 µF' })
        .tant(14, -17, { label: '22' })
        .header(3, 25, 6, { rows: 2, shroud: false, z: 8 })
        .fill(28);
      lay(cpu.build(), 161, oRadar.map((q) => q + 14 * (q > 0)), [-Math.PI / 2, 0, 0]);
      for (const [x, z] of [[-26, 14], [26, 14], [0, -28]]) disc('Стойка плат', gold, [x, Y(152), z], 2, 11, 'y', oRadar, false, 0, 6);
      for (const x of [-32, 32]) lathe('Винт платы', zinc, [x, Y(161) + 0.8, 2 * K], [[0, -6], [1.3, -6], [1.3, 0], [2.6, 0], [2.6, 1.6], [0, 1.6]], oRadar.map((q) => q + 24 * (q > 0)));
      // Шлейф индикатора с фишкой у платы: собран, натянут выдвинутым индикатором, снят
      const ribbon = own(M.plastic({ color: 0x8b949a })),
        tail = [[0, 166, 31], [0, 171, 30], [0, 182, 34], [0, 188, 30], [0, 194, 38]].map(([x, v, z]) => [x, v * K, z * K]),
        bent = (d) => tail.map(([x, y, z], j) => { const w = 1 - Math.max(0, j - 1) / 3; return [x, y - fN[1] * d * w, z - fN[2] * d * w]; });
      tape = LevelRazbor.flex([0, 22, 0].map((d) => {
        const p = bent(d);
        return [[p.slice(1), 0.45, ribbon, 9], [[p[0], [0, (p[0][1] + p[1][1]) / 2, (p[0][2] + p[1][2]) / 2], p[1]], 1.7, hBlack, 3.2]];
      }));
      tape.obj.name = 'Шлейф индикатора';
      mount(tape.obj, [0, TOP, 0], oLcd);
      // СВЧ-ввод: штырь в изоляторе и подпружиненный контакт к уплотнению
      disc('Изолятор СВЧ-ввода', hPtfe, [0, Y(105), 0], 8.6, 24, 'y', oBowl, true, 2.4);
      disc('СВЧ-ввод', gold, [0, Y(107), 0], 2.2, 26, 'y', oBowl);
      const coil = [];
      for (let j = 0; j <= 90; j++) coil.push([3.4 * Math.cos(j * 0.42), 80 + j * 0.12, 3.4 * Math.sin(j * 0.42)]);
      line('Подпружиненный контакт', gold, coil, 0.65, oNut, 180);
      disc('Подпружиненный контакт', gold, [0, Y(77), 0], 2.8, 3, 'y', oNut);
      disc('Кольцо уплотнения', hBlack, [0, Y(92), 0], 14, 2.2, 'y', oNut, true, 11);
      // Клеммный блок по рис. 4-11: три клеммы, PWR/COMM + и −, винт земли снизу
      const sh = new T.Shape();
      sh.moveTo(-31, -4);
      sh.lineTo(-31, 5);
      sh.quadraticCurveTo(-29, 20, -21, 22);
      sh.quadraticCurveTo(-14, 32, 0, 32);
      sh.quadraticCurveTo(26, 30, 31, 5);
      sh.lineTo(31, -4);
      sh.lineTo(28, -13);
      sh.lineTo(14, -13);
      sh.quadraticCurveTo(7, -26, 0, -27);
      sh.quadraticCurveTo(-7, -26, -14, -13);
      sh.lineTo(-28, -13);
      sh.closePath();
      const t = kit({ r: 32, t: 7, color: 'black', px: 20, outline: sh, name: 'Клеммный блок' }),
        ink = '#f1f3ee';
      t.box(0, 1, 30, 17, 5, 0x1c2124);
      for (const x of [-15, -5, 5, 15]) t.box(x, 1, 1.4, 17, 9, 0x262d31);
      for (const x of [-10, 0, 10])
        t.box(x, 1, 7.4, 12, 1, 0xd1d6d9, { z: 11.5, metal: true })
          .cyl(x, 1, 3, 2, 0xdde1e3, { z: 13, metal: true })
          .box(x, 1, 4.6, 0.8, 0.12, 0x1c2124, { z: 14.6 })
          .box(x, 1, 0.8, 4.6, 0.12, 0x1c2124, { z: 14.6 });
      t.text(-10, 13, '+', 5, ink).text(0, 13, '−', 5, ink).text(-5, 20, 'PWR', 3.2, ink).text(-5, 16.4, 'COMM', 3.2, ink)
        .cyl(0, -20, 4.6, 3, 0xd4b24c, { z: 8.5, metal: true })
        .box(0, -20, 6, 1, 0.12, 0x33280a, { z: 11.6 })
        .text(8.5, -9.5, 'ЗЕМЛЯ', 2.4, ink);
      mount(t.build(), bAt(-29), oTerm, [Math.PI / 2 + B, Math.PI, 0]);
      // Жилы от ввода к клеммам: на месте, отведены от клемм, вытянуты вслед за кабелем
      const red = own(M.plastic({ color: 0xd3382c, roughness: 0.45 })), ink2 = own(M.plastic({ color: 0x262b33, roughness: 0.45 })),
        core = (x, y, d, end) => [[-66, y, -6.6], [-42, y, -6.6], [-33, y, 1], [-26, y + 1, 11 + d], [x - 5, -13, 16 + d], [x, -8, 16 + d], [x, end, 14 + d]],
        trail = (y) => [0, 5, 10, 15, 20, 26, 32].map((x) => [x - 66, y, -6.6]);
      wires = LevelRazbor.flex([0, 7, null].map((d) => [[d === null ? trail(-17.6) : core(-10, -17.6, d, 0), 1.1, red], [d === null ? trail(-19.9) : core(0, -19.9, d, 0), 1.1, ink2]]));
      wires.obj.name = 'Жилы кабеля';
      mount(wires.obj, bAt(-29), oTerm, [Math.PI / 2 + B, Math.PI, 0]);
      for (const x of [-22, 22]) {
        const [, y, z] = bAt(-29);
        lathe('Винт клеммного блока', zinc, [x, y + (4 * -Math.sin(B)) + 3.5 * bN[1], z + 4 * Math.cos(B) + 3.5 * bN[2]], [[0, -6], [1.3, -6], [1.3, 0], [2.6, 0], [2.6, 1.6], [0, 1.6]], oTerm).rotation.x = B;
      }
      // Клеммный блок и плата: проходные контакты в перегородке, жгут к колодке платы
      const back = (t, x) => [x, ...bAt(t).slice(1)],
        loom = [[0xd3382c, -7.5], [0x262b33, -2.5], [0x3a8f4a, 2.5], [0xe0a030, 7.5]].map(([color, x]) => [hold(M.plastic({ color })), x]),
        plugAt = [3, Y(161) + 11, 2 * K - 25];
      for (const [, x] of loom)
        for (const [m, r, d] of [[pinM, 0.8, 17], [sealM, 1.9, 5.4]]) {
          const o = disc('Проходные контакты', m, back(-41, x), r, d, 'y', oDome);
          o.rotation.x = B;
        }
      harness = LevelRazbor.flex([0, 1].map((out) => loom.map(([m, x]) => {
        const [, y, z] = back(-50, x), px = plugAt[0] + x * 0.62, end = out ? [x * 0.7, y - 15, z + 5] : [px, plugAt[1] + 2, plugAt[2]];
        return [[back(-46, x), [x, y, z], out ? [x * 0.9, y - 5, z + 4] : [(x + px) / 2, plugAt[1] + 8, plugAt[2] + 6], out ? [x * 0.8, y - 10, z + 5] : [px, plugAt[1] + 6, plugAt[2] + 1], end], 0.75, m];
      }).concat([[out ? [[-7, bAt(-50)[1] - 16, bAt(-50)[2] + 5], [7, bAt(-50)[1] - 16, bAt(-50)[2] + 5]] : [[plugAt[0] - 7, plugAt[1], plugAt[2]], [plugAt[0] + 7, plugAt[1], plugAt[2]]], 2.7, capM]])));
      harness.obj.name = 'Жгут клеммного блока';
      mount(harness.obj, [0, 0, 0], oRadar.map((q) => q + 30 * (q > 0)));
      along('Перегородка отсеков', blue, 219, -66, B, [[0, -44], [40, -44], [40, -40], [0, -40]], oDome);
    });
    for (const p of parts()) if (p.obj.userData.probe) probe.push(p);
    let was = '',
      color = '',
      filled = '',
      cutaway = false,
      state = null;
    const calls = [
      ['Индикатор', 30, Y(215), 44, oFront],
      ['Крышка клемм', 0, Y(238), -58, oRear],
      ['Радарный блок', 0, Y(140), 20, oRadar],
      ['Гайка', 0, Y(84), 20, oNut],
      ['Привалочная плоскость', 40, TOP, 20, up(0)],
      ['Зонд', 0, TOP - 110, 0, rodOff],
    ].map((q) => Object.assign(q, { y0: q[2] }));
    const info = {
      height: 0.62, center: 0.02, spread: 1.36, rise: 0.075, side: 1,
      azimuth: (st) => (st.cut ? -1.12 : st.explode ? -0.95 : AZ),
      calls,
      modes: (st) => {
        cutaway = st.cut;
        cut.set(st.cut ? [[1, 0, 0, 1e-4]] : null);
      },
      off: () => cut.set(null),
      // Касание головки в разрезе: электроника, затем клеммный отсек
      dismantle() {
        const k = state?.mount || 'rod';
        return state && LevelRazbor.r5300({ id: '5300-' + k + (state.noProbe ? '-' : ''), k, parts: parts(), az: AZ, lift: k === 'coax' ? LIFT : 0, K, Y, fN, bN, loose: { wires: wires.set, tape: tape.set, harness: harness.set } });
      },
      miss: (p) => p.y < TOP + 40,
      poses: [
        { x: 0, y: mm(Y(178)), z: 0.012, az: -1.2, ph: 1.25, rad: 0.36 },
        { x: 0, y: mm(Y(205)), z: mm(-40), az: -2.35, ph: 1.05, rad: 0.3 },
      ],
      fit(s) {
        const k = s.mount || 'rod';
        if (was === k) return false;
        was = k;
        const lift = k === 'coax' ? LIFT : 0;
        for (const { obj } of parts()) if (obj.userData.head) obj.userData.y = mm(lift);
        calls.forEach((q, i) => (q[2] = q.y0 + (i < 4 ? lift : 0)));
        info.height = 0.59 + mm(lift);
        info.center = 0.018 + mm(lift) / 2;
        info.calls = k === 'chamber' ? [...calls, ...[['Верхний вентиль', 'up', -36], ['Нижний вентиль', 'low', 36]].map(([t, v, h]) => [t, dir.x * 100, BOT + inlets[v] + h, dir.z * 100, [dir.x * 30, 0, dir.z * 30]])] : calls;
        info.poses[0].y = mm(Y(178) + lift);
        info.poses[1].y = mm(Y(205) + lift);
        return true;
      },
      key: (s) => [s.mount, s.level.toFixed(3), s.cl.toFixed(4), s.valves.low.u.toFixed(4), s.valves.up.u.toFixed(4), s.product, !!s.obstacle, s.noProbe, s.view, s.r?.status, Math.floor(performance.now() / 1000) % 2, s.pulse ? performance.now() : 0].join(),
      update(s, out = 0) {
        const k = s.mount || 'rod',
          narrow = k === 'chamber',
          top = LevelModel.seen(s) * SCALE;
        state = s;
        for (const { obj } of parts()) {
          const u = obj.userData;
          if (u.only || u.probe) obj.visible = (!u.only || u.only.includes(k)) && !(u.probe && s.noProbe);
          u.hidden = !obj.visible && !!u.only && !u.only.includes(k);
        }
        beam.visible = !!s.obstacle && !s.obstacle.rim && !narrow;
        // Вводы: до затвора уровень камеры, за ним — уровень ёмкости. В разносе труб нет на местах, продукт в них скрыт
        const size = [narrow, cutaway, top.toFixed(2), s.level.toFixed(3)].join();
        if (size !== filled) {
          filled = size;
          product.set(fill(narrow ? chamber : round, top, { az: AZ, side: 1, cut: cutaway }));
          feed.forEach((o, j) => {
            const h = inlets[j < 2 ? 'low' : 'up'],
              q = narrow && (j % 2 ? pipe(h, inlets.r, inlets.gate + 3.2, inlets.end - 0.3, s.level * SCALE) : pipe(h, inlets.r, inlets.from, inlets.gate - 3.2, top));
            o.userData.full = !!q;
            if (q) product.put(o, q);
          });
        }
        for (const o of feed) {
          o.visible = narrow && o.userData.full && out < 0.001;
          o.userData.hidden = !narrow;
        }
        for (const v of spindles) {
          const { u } = s.valves[v.k];
          if (u === v.was) continue;
          v.was = u;
          const { angle, lift } = stem(u),
            spin = new T.Quaternion().setFromAxisAngle(face, angle);
          for (const q of v.list) {
            q.p.base.copy(q.at).addScaledVector(face, mm(lift));
            if (q.spin) q.p.obj.quaternion.copy(spin).multiply(q.turn);
          }
        }
        if (color !== s.product) {
          color = s.product;
          liquidM.color.set({ water: 0x2f8fe0, acid: 0x53c9b2, oil: 0xb9791c }[color]);
          topM.color.set({ water: 0x9bd4ff, acid: 0xb6f3e6, oil: 0xf0bf62 }[color]);
        }
        pulse.visible = echo.visible = !!s.pulse && !s.noProbe;
        if (pulse.visible) {
          const hit = s.r?.hit ? Math.min(2.9, s.r.hit.d) : 2.9,
            u = (performance.now() / 1600) % 1,
            d = hit * (u < 0.5 ? 2 * u : 2 - 2 * u);
          pulse.visible = u < 0.5;
          echo.visible = u >= 0.5;
          pulse.userData.y = echo.userData.y = mm(TOP - d * SCALE);
        }
        // РЭ §6.2.1: нижняя строка каждую секунду меняет имя параметра и единицу
        const [a, b] = (s.view || '— ').split('|');
        lcd(a, b === 'm' && Math.floor(performance.now() / 1000) % 2 ? 'LEVEL' : b || '');
        return true;
      },
      shift: (p) => p.obj.userData.y || 0,
    };
    for (const o of feed) o.rotation.y = Math.atan2(-dir.z, dir.x);
    // Двойное касание вентиля крутит маховик. Палец шире детали: пробуем точки вокруг, ближние первыми
    const ray = new T.Raycaster(),
      wheelAt = (e) => {
        const b = canvas.getBoundingClientRect(),
          list = parts().map((p) => p.obj).filter((o) => o.visible);
        for (const r of [0, 11, 22])
          for (let j = 0; j < (r ? 8 : 1); j++) {
            const x = e.clientX + r * Math.cos((j * Math.PI) / 4), y = e.clientY + r * Math.sin((j * Math.PI) / 4);
            ray.setFromCamera(new T.Vector2((2 * (x - b.left)) / b.width - 1, 1 - (2 * (y - b.top)) / b.height), cam);
            const hit = ray.intersectObjects(list, true).find((h) => !h.object.material.transparent);
            // Стенка камеры и фланцы загораживают вентиль, крепёж отвода — ещё не вентиль
            if (hit?.object.userData.valve && /вентил|маховик/i.test(hit.object.name)) return hit.object.userData.valve;
          }
        return null;
      };
    MachineKit.twice(canvas, (e) => {
      if (!group.visible || state?.mount !== 'chamber') return;
      const k = wheelAt(e);
      if (k) LevelModel.setValve(state, k, !state.valves[k].open, still.matches);
    });
    return info;
  }
  return { build };
})();
