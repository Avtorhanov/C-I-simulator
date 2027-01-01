/*
Сцены ADL9 и AML9 для HartView: сосуд, выносная колонка сбоку, отсечные вентили, дренаж, прибор.
Внешний вид — фотографии приборов и рисунки ТО A9 Systems (03.2026): ADL9 — вариант 3 «Боковая установка», с. 4; AML9 — рис. 2.1, с. 6.
Миллиметры сцены: расстояние между патрубками всегда LS, у ADL9 это 600 мм, у AML9 — 800 мм. Корпус преобразователя крупнее масштаба.
В ТО нет чертежа внутренностей: рычаг, торсионная трубка, тензомеханизм и волновод показаны по описанию принципа действия, платы условные.
Поворот трубки увеличен в 3 раза, иначе его не видно. Логотипа и надписей изготовителя нет намеренно.
*/
const A9Parts = (() => {
  const Y0 = -150, // ось нижнего патрубка
    LS = 250,
    TOP = Y0 + LS,
    TX = -110, // ось сосуда
    TR = 44,
    RC = 15, // наружный радиус колонки
    RI = 13.2,
    ZT = -20, // ось торсионной трубки за осью колонки: рычаг выходит к буйку
    HY = 156,
    ARM = 3; // увеличение угла
  const RED = 0xd3202a, WHITE = 0xf1f2f0;
  const colors = { oil: [0xb9791c, 0xf0bf62], light: [0xd9b13c, 0xffe7a0], water: [0x2f8fe0, 0x9bd4ff] };
  const oval = (r, y0, b, down) =>
    Array.from({ length: 15 }, (_, j) => {
      const t = ((down ? j : 14 - j) / 14) * (Math.PI / 2);
      return [r * Math.sin(t), y0 + b * Math.cos(t)];
    });

  const build = (kind) => (c) => {
    const { T, M, G, mm, add, disc, box, lathe, mount, kit, ownCut, parts } = c,
      aml = kind === 'aml9',
      spec = A9Model.kinds[kind],
      sy = (h) => (h / spec.L) * LS; // мм прибора → мм сцены
    const up = (y) => [0, y, 0],
      steel = M.stainless(),
      dark = M.steelDark(),
      black = M.rubber(),
      gold = M.brass(),
      castM = M.steelDark({ roughness: 0.55 }),
      holds = (m) => ((m.clippingPlanes = null), m),
      whole = holds(M.stainless()),
      nut = holds(M.steelDark()),
      cord = holds(M.rubber());
    const tag = (n, set) => {
      for (const p of parts().slice(n)) Object.assign(p.obj.userData, set);
    };

    // ───────── Сосуд с вырезом к наблюдателю
    const AZ = 0.3,
      from = AZ + LevelTank.OPEN,
      len = Math.PI * 2 - 2 * LevelTank.OPEN,
      BASE = Y0 - 44,
      HT = LS + 78,
      shellM = holds(M.stainless({ color: [0.6, 0.66, 0.71], roughness: 0.34 })),
      cutM = new T.MeshBasicMaterial({ color: new T.Color(MachineKit.WALL).multiplyScalar(0.86), toneMapped: false, side: T.DoubleSide });
    shellM.side = T.DoubleSide;
    const inner = [...oval(TR, 0, -20, true), ...oval(TR, HT, 20)],
      outer = [...oval(TR + 3, 0, -23, true), ...oval(TR + 3, HT, 23)],
      wall = [...outer, ...inner.slice().reverse()].map(([r, y]) => [r, BASE + y]);
    add('Сосуд', G.lathe(wall.map(([r, y]) => [mm(r), mm(y)]), 72, { phi0: from, phiLen: len }), shellM, [TX, 0, 0], 'y', [-40, 0, 0], true);
    const face = new T.Shape(wall.map(([r, y]) => new T.Vector2(mm(r), mm(y))));
    for (const a of [from, from + len]) add('Срез стенки', new T.ShapeGeometry(face), cutM, [TX, 0, 0], 'y', [-40, 0, 0], true).rotation.y = a - Math.PI / 2;
    for (const a of [1.7, 3.6, 5.6]) {
      const x = TX + 34 * Math.sin(a), z = 34 * Math.cos(a);
      disc('Опора сосуда', dark, [x, BASE - 26, z], 4, 34, 'y', [-40, 0, 0]);
      disc('Опора сосуда', dark, [x, BASE - 44, z], 9, 3, 'y', [-40, 0, 0]);
    }
    disc('Штуцер сосуда', steel, [TX, BASE + HT + 30, 0], 8, 22, 'y', [-40, 0, 0], false, 5.5);
    disc('Штуцер сосуда', steel, [TX, BASE + HT + 42, 0], 16, 5, 'y', [-40, 0, 0], false, 5.5);
    disc('Штуцер сосуда', steel, [TX, BASE - 32, 0], 8, 22, 'y', [-40, 0, 0], false, 5.5);
    disc('Штуцер сосуда', steel, [TX, BASE - 44, 0], 16, 5, 'y', [-40, 0, 0], false, 5.5);
    const liquid = (color, opacity) => new T.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.12, metalness: 0, depthWrite: false }),
      mirror = () => new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, roughness: 0.08, side: T.DoubleSide }),
      tankM = liquid(0, 0.62), tankTop = mirror(), colM = liquid(0, 0.62), colTop = mirror(),
      tankFluid = LevelParts.product(c, tankM, tankTop, [TX, BASE, 0]),
      tankForm = { bore: inner, open: [-99, 999], face: 999 };
    parts().slice(-2).forEach((p) => p.off.set(mm(-40), 0, 0));

    // ───────── Колонка
    const LOW = aml ? Y0 - 76 : Y0 - 34, // дно колонки
      HIGH = aml ? TOP + 30 : TOP + 34, // верх трубы
      colFluid = LevelParts.product(c, colM, colTop, [0, LOW, 0]),
      colForm = { bore: [[0, 0.5], [RI, 0.5], [RI, HIGH - LOW]], open: [998, 999], face: 999 };
    parts().slice(-2).forEach((p, i) => (p.obj.name = i ? 'Поверхность продукта в колонке' : 'Продукт в колонке'));
    disc('Выносная колонка', steel, [0, (LOW + HIGH) / 2, 0], RC, HIGH - LOW, 'y', up(0), true, RI, 72);
    const knobs = {};
    const Q = (axis, a) => new T.Quaternion().setFromAxisAngle(new T.Vector3(...axis), a);
    // Патрубки: фланец сосуда, отсечной вентиль, фланец колонки. Двойное касание вентиля открывает и закрывает его
    for (const [k, y] of [['low', Y0], ['up', TOP]]) {
      const name = k === 'low' ? 'Нижний отсечной вентиль' : 'Верхний отсечной вентиль',
        out = [-20, 0, 0];
      disc('Патрубок сосуда', steel, [TX + TR + 7, y, 0], 6, 13, 'x', [-40, 0, 0], false, 4);
      disc('Патрубок сосуда', steel, [-52, y, 0], 13, 4, 'x', [-40, 0, 0], false, 4);
      disc('Патрубок колонки', steel, [-19, y, 0], 6, 12, 'x', up(0), false, 4);
      disc('Патрубок колонки', steel, [-25, y, 0], 13, 4, 'x', up(0), false, 4);
      const n = parts().length;
      disc(name, castM, [-47.8, y, 0], 13, 4, 'x', out, false, 4);
      disc(name, castM, [-29.2, y, 0], 13, 4, 'x', out, false, 4);
      disc(name, castM, [-38.5, y, 0], 9, 15, 'x', out, false, 4);
      disc(name, castM, [-38.5, y, 9], 6.5, 9, 'z', out);
      disc(name, castM, [-38.5, y, 14.5], 9, 3, 'z', out, false, 0, 6);
      disc('Шпиндель вентиля', steel, [-38.5, y, 21], 1.7, 12, 'z', out);
      const wheel = parts().length,
        M2 = holds(M.paint({ color: 0x2b6cb0, roughness: 0.45 }));
      add('Маховик', new T.TorusGeometry(mm(9), mm(1.5), 12, 40), M2, [-38.5, y, 27], 'y', out);
      for (const a of [0, Math.PI / 2]) add('Маховик', new T.CylinderGeometry(mm(1), mm(1), mm(17), 10), M2, [-38.5, y, 27], 'y', out).userData.spoke = a;
      knobs[k] = parts().slice(wheel).map((p) => p.obj);
      tag(n, { valve: k });
      for (let j = 0; j < 4; j++) {
        const a = ((j + 0.5) * Math.PI) / 2;
        for (const x of [-50, -27]) add('Крепёж', new T.CylinderGeometry(mm(1.4), mm(1.4), mm(13), 6), dark, [x, y + 10 * Math.cos(a), 10 * Math.sin(a)], 'x', x < -40 ? [-30, 0, 0] : [-10, 0, 0]);
      }
    }

    // Дренажный шаровой кран
    const DY = aml ? LOW - 36 : LOW - 15;
    {
      const n = parts().length, off = up(-34), blue = holds(M.paint({ color: 0x1e4fb0 }));
      disc('Дренажный кран', whole, [0, DY + 8, 0], 4.4, 16, 'y', off, false, 2.5);
      disc('Дренажный кран', whole, [0, DY + 4, 0], 6.6, 7, 'y', off, false, 0, 6);
      disc('Дренажный кран', whole, [0, DY - 5, 0], 7.6, 12, 'y', off);
      disc('Дренажный кран', whole, [0, DY - 14, 0], 6.2, 7, 'y', off, false, 2.5, 6);
      disc('Дренажный кран', whole, [0, DY - 5, 7], 3, 8, 'z', off, false, 0, 6);
      const lever = parts().length,
        // Ручка: точка опоры на штоке, вдоль трубы — открыто, поперёк — закрыто
        grip = new T.BoxGeometry(mm(34), mm(5), mm(1.8)).translate(mm(-14), 0, 0);
      add('Ручка дренажа', grip, blue, [0, DY - 5, 12], 'y', off);
      add('Ручка дренажа', G.disc(mm(3.4), mm(2.6), mm(0.3), 6), whole, [0, DY - 5, 13.4], 'z', off);
      knobs.drain = [parts()[lever].obj];
      tag(n, { valve: 'drain' });
    }

    // Табличка на колонке без реквизитов изготовителя
    {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 320;
      const x = cv.getContext('2d');
      x.fillStyle = '#c9ccca';
      x.fillRect(0, 0, 256, 320);
      x.fillStyle = '#23303a';
      x.font = '700 25px Arial';
      const rows = aml ? ['Уровнемер магнитный', 'Шкала 0–800 мм', 'Плотность 800 кг/м³', '18–30 В, 4–20 мА', 'IP65'] : ['Уровнемер буйковый', 'Шкала 0–600 мм', 'Плотность 800 кг/м³', '24 В, 4–20 мА', 'Точность 0,5 %', 'IP66'];
      rows.forEach((t, i) => x.fillText(t, 10, 44 + i * 48, 238));
      const map = new T.CanvasTexture(cv);
      map.colorSpace = T.SRGBColorSpace;
      const y = aml ? Y0 - 30 : Y0 + 40;
      add('Табличка', new T.PlaneGeometry(mm(21), mm(26)), new T.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.3 }), [0, y, RC + 2.3], 'y', [0, 0, 26]);
      box('Табличка', whole, [0, y, RC + 0.9], 22, 27, 2, 0.4, [0, 0, 26]);
    }

    // ───────── Преобразователь: белый корпус, красные крышки, экран спереди, клеммы сзади
    const headCut = ownCut([new T.Plane(new T.Vector3(1, 0, 0), 1e5)]),
      own = (m) => headCut.wrap(m);
    let lcdMap, lcdCtx;
    const wires = [];
    // neckM — краска горловины: её вскрывает разрез датчика. leads — провода датчика до горловины, точки сцены:
    // {name, start(j) — путь провода j}. Дальше все идут одинаково: через горловину к разъёму платы.
    function head([hx, hy, hz], yaw, neck, lift, neckM, leads) {
      const q = Q([0, 1, 0], yaw), C = Math.cos(yaw), S = Math.sin(yaw),
        at = ([x, y, z]) => [hx + x * C + z * S, hy + y, hz - x * S + z * C],
        dir = (x, y, z) => { const p = at([x, y, z]); return [p[0] - hx + lift[0], p[1] - hy + lift[1], p[2] - hz + lift[2]]; },
        // Деталь в осях корпуса: l — место, z — к экрану
        H = (name, geo, m, l, axis, off, shell) => {
          const o = add(name, geo, m, at(l), axis, dir(...off), shell);
          o.quaternion.premultiply(q);
          return o;
        },
        turn = (name, m, pts, z, off, shell = true) => H(name, G.lathe(pts.map(([r, y]) => [mm(r), mm(y)]), 64), m, [0, 0, z], 'z', off, shell),
        ring = (r, h, ri = 0, seg = 48) => G.disc(mm(r), mm(h), mm(Math.min(0.8, h * 0.1)), seg, mm(ri)),
        plate = (b, l, off, back) => {
          const o = mount(b, at(l), dir(...off));
          o.quaternion.copy(q);
          if (back) o.quaternion.multiply(Q([0, 1, 0], Math.PI));
          return o;
        };
      const white = own(M.paint({ color: WHITE, roughness: 0.4 })), red = own(M.paint({ color: RED, roughness: 0.75, clearcoat: 0, specularIntensity: 0.25, envMapIntensity: 0.55 })), rub = own(M.rubber()), bez = own(M.plastic({ color: 0x15181b })), met = own(M.stainless());
      H('Корпус преобразователя', LevelParts.cast(T, A9Bodies[kind]), white, [0, 0, 0], 'y', [0, 0, 0], true);
      H('Корпус преобразователя', LevelParts.cast(T, A9Bodies[kind + 'Neck']), neckM, [0, 0, 0], 'y', [0, 0, 0], true);
      const front = [0, 0, 62], rear = [0, 0, -58];
      turn('Крышка с окном', red, [[19, 41], [30, 41], [32.6, 38], [32.6, 21], [27.6, 21], [27.6, 34], [19, 34]], 0, front);
      turn('Крышка клемм', red, [[0, -45], [30, -45], [32.6, -42], [32.6, -27], [27.6, -27], [27.6, -38], [0, -38]], 0, rear);
      const lug = G.rbox(mm(9), mm(4), mm(13), mm(1), 2);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4, l = [32.2 * Math.sin(a), 32.2 * Math.cos(a)];
        for (const [n, z, off] of [['Крышка с окном', 30.5, front], ['Крышка клемм', -35.5, rear]]) H(n, lug, red, [l[0], l[1], z], 'y', off, true).quaternion.multiply(Q([0, 0, 1], -a));
      }
      H('Стекло окна', ring(20.5, 1.6), M.glass({ transmission: 0, opacity: 0.14 }), [0, 0, 36], 'z', front, true);
      // Экран и клавиши
      const see = [0, 0, 40];
      // Блок индикации: рамка, за ней стекло экрана с подсветкой и своя плата. В разрезе каждый слой своего цвета
      const layer = (color) => own(M.plastic({ color, cap: color, roughness: 0.55 }));
      turn('Блок индикации', bez, [[20.6, 21], [22.6, 21], [22.6, 28.4], [0, 28.4], [0, 27.3], [20.6, 27.3]], 0, see, false);
      H('Стекло экрана', G.rbox(mm(31), mm(20), mm(1.5), mm(0.2), 1), layer(0x9fb7a4), [0, aml ? 0.5 : 2, 26.4], 'y', see);
      H('Подсветка экрана', G.rbox(mm(31), mm(20), mm(0.9), mm(0.15), 1), layer(0xf0ead2), [0, aml ? 0.5 : 2, 25.1], 'y', see);
      H('Плата индикатора', ring(20.3, 1.5), layer(0x1f63a8), [0, 0, 23.8], 'z', see);
      H('Плата индикатора', G.rbox(mm(6), mm(8), mm(1.5), mm(0.2), 1), layer(0x17191c), [-11, 4, 22.3], 'y', see);
      const cv = document.createElement('canvas');
      cv.width = 384;
      cv.height = 224;
      lcdCtx = cv.getContext('2d');
      lcdMap = new T.CanvasTexture(cv);
      lcdMap.colorSpace = T.SRGBColorSpace;
      lcdMap.anisotropy = 4;
      H('Экран', new T.PlaneGeometry(mm(27), mm(15.75)), own(new T.MeshBasicMaterial({ map: lcdMap, toneMapped: false })), [0, aml ? 0.5 : 2, 28.8], 'y', see);
      const key = own(M.plastic({ color: 0x59636b }));
      for (const [x, y] of aml ? [[0, 14], [-6, -14], [6, -14]] : [[-8, -13], [0, -13], [8, -13]]) H('Клавиша', ring(2, 1.6), key, [x, y, 29], 'z', see);
      // Плата электроники: вид и разводка условные. Со стороны датчика край срезан — там проходят его провода
      const side = neck === 'x', PZ = 10, outline = new T.Shape(), a0 = side ? Math.PI : -Math.PI / 2, da = Math.acos(16 / 20);
      outline.absarc(0, 0, 20, a0 + da, a0 + 2 * Math.PI - da);
      outline.closePath();
      // TY — середина шлейфа индикатора по высоте
      const TY = side ? 3.4 : 3.2;
      const main = MachineKit.board({ r: 20, outline, seed: aml ? 83 : 61, px: 22, traces: 70, name: 'Плата электроники' }),
        PLUG = side ? [5, -10] : [0, -10.5], POST = side ? [[8.4, 15.7], [12.6, -12.6], [-10.2, -14.6]] : [[10.2, 14.6], [-10.2, 14.6], [-14.6, -10.2]];
      main.plug(...PLUG, 4, { pitch: 2, z: 3, rot: side ? 90 : 0 }).ffc(1, TY, 8, { rot: -90 });
      for (const x of [-5, 0, 5]) main.cyl(x, 14, 1.5, 1, 0xd8b659, { metal: true });
      if (side) main.qfp(10, 1, { size: 9, n: 11, label: ['MCU', '32 бит'] }).soic(-6, -7.6, { n: 16, h: 4, label: ['HART', 'МОДЕМ'] }).soic(-9.5, 9, { n: 8, label: 'АЦП' }).soic(12.5, 9.9, { n: 8, label: ['ЦАП', '4–20'] });
      else main.qfp(10, 3, { size: 9, n: 11, label: ['MCU', '32 бит'] }).soic(-8, 0.8, { n: 16, h: 4, rot: 90, label: ['HART', 'МОДЕМ'] }).soic(-7.5, 9.5, { n: 8, label: 'ТАКТ' }).soic(9.8, -10.6, { n: 8, label: ['ЦАП', '4–20'] }).elcap(-15.6, 1, { r: 2.4, h: 5, label: '22 µF' });
      const pcbOff = [0, 0, 20], still = [0, 0, 0], post = own(M.stainless());
      plate(main.build(), [0, 0, PZ], pcbOff);
      // Стойки: на трёх держится плата, на трёх — блок индикации
      for (const [x, y] of POST) {
        H('Стойка платы', ring(2.1, PZ - 3.8, 0, 6), whole, [x, y, (PZ - 0.8 + 3) / 2], 'z', still);
        H('Стойка индикатора', ring(2.1, 23.05 - PZ - 0.8, 0, 6), post, [x, y, (PZ + 0.8 + 23.05) / 2], 'z', [0, 0, 28]);
      }
      // Проходные контакты в изоляторах: питание и сигнал между клеммами и платой
      for (const x of [-5, 0, 5]) {
        H('Проходные контакты', ring(0.75, 16, 0, 16), holds(M.gold()), [x, 14, 3.6], 'z', still);
        H('Проходные контакты', ring(2, 4.6, 0, 24), holds(M.ceramic()), [x, 14, 1], 'z', still);
      }
      // Шлейф индикатора: пристёгнут, отстёгнут от блока. Ширина — вдоль x группы, поэтому группа повёрнута
      H('Разъём индикатора', G.rbox(mm(4.4), mm(11), mm(2.2), mm(0.3), 1), holds(M.plastic({ color: 0xe9e4d2 })), [-3.2, TY, 21.9], 'y', see);
      const mats = LevelRazbor.tapeMats(M, holds),
        tape = LevelRazbor.flex([[[3, 12.2], [5.2, 12.8], [6.8, 15], [6, 18.4], [2.8, 21], [-1.4, 21.9]], [[3, 12.2], [5.2, 12.8], [7.2, 15.4], [7.8, 19], [7.4, 22.6], [6.4, 26]]].map((p) => LevelRazbor.tape(p.map(([x, z]) => [0, -x, z]), mats)));
      tape.obj.name = 'Шлейф индикатора';
      const tapeOff = dir(0, 0, 26);
      mount(tape.obj, at([0, TY, 0]), tapeOff);
      tape.obj.quaternion.copy(q).multiply(Q([0, 0, 1], Math.PI / 2));
      // Провода датчика: своё начало, общий путь через горловину, фишка на плате; вторая форма — снятая фишка
      const run = (d, j, z, v = 0) => at(side ? [-d, j + v, z] : [j + v, -d, z]),
        paints = [0xe0a030, 0x3a8f4a, 0xd8d8d8, 0xc0392b].map((color) => holds(M.plastic({ color }))),
        sense = leads.map(({ name, start }) => {
          const f = LevelRazbor.flex([
            side ? [[30, 0.7, 8], [22.4, 1, 8.4], [20.4, 1.3, 12, -1], [17.4, 1.2, 16.4, -2.8], [6, 1.4, 17.8, -8.6], [-1.6, 2, 18, -10], [-5, 2, 16.6, -10]]
              : [[30, 0.7, 8], [22.4, 1, 8.4], [20.4, 1.5, 11.5], [18.6, 1.9, 15.6], [14.6, 2, 17.8], [10.6, 2, 16.6]],
            side ? [[30, 0.7, 8], [22.4, 1, 8.4], [21.4, 1.3, 12, -1], [21, 1.4, 15.4, -2], [20.4, 1.6, 18.4, -4], [19.6, 1.8, 21, -7], [18.6, 1.8, 23, -10]]
              : [[30, 0.7, 8], [22.4, 1, 8.4], [21.6, 1.5, 11.5], [21.4, 1.7, 15], [20.6, 1.8, 18.6], [19, 1.8, 21.6]],
          ].map((way) => paints.map((m, i) => {
            const j = i - 1.5;
            return [[...start(j), ...way.map(([d, k, z, v]) => run(d, j * k, z, v))], 0.5, m];
          })));
          f.obj.name = name;
          mount(f.obj, [0, 0, 0], lift);
          return f;
        });
      const loose = { tape: tape.set, sense: (t) => sense.forEach((f) => f.set(t)) };
      const t = kit({ r: 21, t: 5, color: 'black', px: 22, name: 'Клеммный блок' });
      t.terminal(0, 1, 3, { pitch: 10, depth: 12, z: 8, color: 0x2b3338 }).text(-10, 11, '+', 6).text(0, 11, '−', 6).text(10, 11, '⏚', 5).text(0, -13, '24 В DC', 4.4);
      plate(t.build(), [0, 0, -8], [0, 0, -26], true);
      H('Клеммный блок', ring(21, 1.8), holds(M.plastic({ color: 0x17191b })), [0, 0, -4.6], 'z', [0, 0, -26]);
      // Заглушка свободного ввода, кабельный ввод, наружный винт земли
      const boss = (m, l, axis, r, h, off, ri = 0, seg = 48, name = 'Кабельный ввод') => H(name, ring(r, h, ri, seg), m, l, axis, off, true), EZ = -13;
      boss(side ? rub : met, [0, 37, EZ], 'y', 8.5, 4, [0, 16, 0], 0, side ? 48 : 6, 'Заглушка ввода');
      boss(met, [0, 30, EZ], 'y', 7.2, 11, [0, 16, 0], 0, 48, 'Заглушка ввода');
      H('Корпус преобразователя', ring(3.2, 2.2, 0, 6), met, [32.4, -13.4, -6], 'x', still);
      const gland = side ? (d) => [0, -d, EZ] : (d) => [-d, 0, EZ], ga = side ? 'y' : 'x', go = side ? [0, -16, 0] : [-14, 0, 0];
      boss(rub, gland(31), ga, 7.2, 10, go, 3.4);
      boss(rub, gland(39), ga, 8.6, 7, go, 3.4, 6);
      boss(rub, gland(45), ga, 6.8, 6, go, 3.4);
      const L = (l) => new T.Vector3(...at(l).map(mm)),
        path = side ? [[0, -34, EZ], [0, -56, EZ], [2, -80, -15], [16, -100, -26]] : [[-34, 0, EZ], [-54, 0, EZ], [-64, -14, -16], [-66, -44, -20]],
        ends = path.map(L),
        last = ends.at(-1),
        floor = side ? [[mm(6), mm(-60), 0], [mm(6), mm(-280), 0]] : [[0, mm(-90), mm(-6)], [0, mm(-330), mm(-6)]];
      for (const [x, y, z] of floor) ends.push(last.clone().add(new T.Vector3(x, y, z)));
      add('Кабель петли', new T.TubeGeometry(new T.CatmullRomCurve3(ends, false, 'catmullrom', 0.3), 80, mm(2.8), 10, false), cord, [0, 0, 0], 'y', dir(...go));
      for (const [i, x, color] of [[0, 10, 0xd3382c], [1, 0, 0x2a4fb8]]) {
        // Конец жилы входит в окно клеммы под винт
        const start = side ? [[1 - i * 2, -32, EZ], [2 - i * 3, -22, -14.5], [(x + 2 - i * 3) / 2, -16.5, -16]] : [[-32, i * 2 - 1, EZ], [-21.5, i * 3 - 4, -16.5], [-17 + i * 2, -13 + i * 3, -19], [(x - 16) / 2, -15 + i * 3, -18.4]];
        const g = new T.TubeGeometry(new T.CatmullRomCurve3([...start, [x, -12, -15], [x, -7.4, -13.3], [x, -3.4, -13.2]].map(L), false, 'centripetal'), 60, mm(0.9), 8, false);
        wires.push(add('Жилы кабеля', g, holds(M.plastic({ color })), [0, 0, 0], 'y', dir(0, 0, -20)));
      }
      return { plane: [-C, 0, S, mm(hx * C - hz * S)], sense, loose };
    }

    let info;
    if (!aml) {
      // ═════════ ADL9: верхняя камера, рычаг, торсионная трубка, буёк на цепочке
      const topOff = up(70), armOff = [24, 0, 0], headOff = [40, 0, 0];
      disc('Дно колонки', steel, [0, LOW - 1.5, 0], RC, 4, 'y', up(0));
      disc('Нижний фланец камеры', steel, [0, HIGH - 4, 0], 46, 9, 'y', up(0), false, RC - 0.4);
      disc('Прокладка камеры', black, [0, HIGH + 1.4, 0], 33, 1.6, 'y', up(8), false, 27);
      const CT = HIGH + 46;
      disc('Верхняя камера', steel, [0, (HIGH + 2 + CT) / 2, 0], 33, CT - HIGH - 2, 'y', up(20), true, 29, 72);
      disc('Прокладка камеры', black, [0, CT + 0.8, 0], 33, 1.6, 'y', up(48), false, 27);
      disc('Верхний фланец', steel, [0, CT + 6.2, 0], 46, 9, 'y', topOff);
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3, x = 40 * Math.sin(a), z = 40 * Math.cos(a), s = HIGH - 20, e = CT + 25;
        add('Шпилька', new T.CylinderGeometry(mm(2.5), mm(2.5), mm(e - s), 14), dark, [x, (s + e) / 2, z], 'y', topOff);
        for (const y of [CT + 14, HIGH - 12]) add('Гайка шпильки', G.disc(mm(5.2), mm(6), mm(0.5), 6), steel, [x, y, z], 'y', y > CT ? up(88) : up(-16));
      }
      // Патрубок торсионной трубки и чувствительный узел: своё вскрытие по z = ZT
      const armCut = ownCut([new T.Plane(new T.Vector3(0, 0, -1), 1e5)]), wrap = (m) => armCut.wrap(m),
        aSteel = wrap(M.stainless()), aWhite = wrap(M.paint({ color: WHITE, roughness: 0.4 })), aBlack = wrap(M.rubber());
      disc('Патрубок торсионной трубки', aSteel, [45, HY, ZT], 9.5, 40, 'x', armOff, true, 6.6);
      disc('Патрубок торсионной трубки', aSteel, [66, HY, ZT], 21, 4, 'x', armOff, true, 3.6);
      disc('Уплотнение узла', aBlack, [69, HY, ZT], 22.6, 2.4, 'x', headOff, true, 18);
      const cup = G.lathe([[4.6, 31], [17, 31], [22.6, 25], [23.6, 4], [22, 0], [19.4, 0], [19.4, 21.5], [15.6, 26.5], [4.6, 26.5]].map(([r, y]) => [mm(r), mm(y)]), 64);
      add('Корпус чувствительного узла', cup, aWhite, [70, HY, ZT], 'x', headOff, true);
      // Рычаг: ось — торсионная трубка, конец — над осью колонки
      const leverM = holds(M.titanium()), tubeM = holds(M.titanium({ roughness: 0.2 })), rodM = holds(M.brass()),
        lever = add('Рычаг', G.rbox(mm(6), mm(4), mm(-ZT + 6), mm(0.8), 2).translate(0, 0, mm(-ZT / 2)), leverM, [0, HY, ZT], 'y', up(20)),
        hub = add('Рычаг', G.disc(mm(5), mm(9), mm(0.5), 40, mm(3.1)), leverM, [0, HY, ZT], 'x', up(20));
      disc('Торсионная трубка', tubeM, [31, HY, ZT], 3, 70, 'x', armOff, false, 1.9);
      disc('Торсионная трубка', tubeM, [66.2, HY, ZT], 6, 3, 'x', armOff, false, 1.9);
      const rod = add('Передающий стержень', G.disc(mm(1.2), mm(84), mm(0.2), 24), rodM, [40, HY, ZT], 'x', [32, 0, 0]);
      // Красная риска вдоль трубки: при нагрузке превращается в винтовую линию
      const N = 40, markG = new T.BufferGeometry(), mPos = new Float32Array((N + 1) * 6), mIdx = [];
      markG.setAttribute('position', new T.BufferAttribute(mPos, 3));
      for (let i = 0; i < N; i++) mIdx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      markG.setIndex(mIdx);
      add('Риска закручивания', markG, new T.MeshBasicMaterial({ color: 0xff3b30, side: T.DoubleSide, toneMapped: false }), [0, HY, ZT], 'y', armOff).frustumCulled = false;
      // Тензорезистивный механизм: кулачок стержня изгибает балку с тензорезисторами
      const cam = add('Кулачок стержня', G.rbox(mm(3), mm(2.4), mm(11), mm(0.5), 2).translate(0, 0, mm(4.5)), rodM, [81, HY, ZT], 'y', headOff),
        beam = add('Балка с тензорезисторами', G.rbox(mm(20), mm(1.2), mm(6), mm(0.2), 2).translate(mm(-9), 0, 0), holds(M.steel()), [94, HY - 2.6, ZT + 8], 'y', headOff);
      const gauge = holds(M.gold({ roughness: 0.4 }));
      for (const x of [-5, -11]) {
        const g = new T.Mesh(new T.BoxGeometry(mm(3.4), mm(0.25), mm(3.6)), gauge);
        g.position.set(mm(x), mm(0.75), 0);
        beam.add(g);
      }
      box('Балка с тензорезисторами', holds(M.steelDark()), [94.4, HY - 5, ZT + 8], 3.6, 10, 8, 0.6, headOff);
      disc('Соединительная муфта', aBlack, [105, HY, ZT], 12.8, 8.4, 'x', headOff, true, 8.4);
      disc('Соединительная муфта', aBlack, [102.4, HY, ZT], 9.4, 8, 'x', headOff, true, 4.6);
      // Ось корпуса поперёк патрубка: горловина соосна чувствительному узлу
      const HX = 140, H = head([HX, HY, ZT - 8], 0, 'x', headOff, aWhite, [{
        name: 'Провода тензорезисторов', start: (j) => [[84.5 + (j > 0 ? -5 : 0), HY - 1.8, ZT + 8 + j * 0.8], [88, HY + 2 + j, ZT + 7 + j], [94, HY + 3 + j * 0.8, ZT + 2 + j * 0.8], [101, HY + j * 0.7, ZT + j * 0.3]],
      }]);
      // Буёк: запаянный полый цилиндр во всю длину диапазона
      const buoyM = M.stainless({ color: [0.74, 0.75, 0.76], roughness: 0.26 }), fall = [52, -34, 34], h = LS / 2,
        hang = [],
        put = (o) => (hang.push(o), o);
      put(add('Буёк', G.lathe([[0, -h], [7.2, -h], [8.6, -h + 1.4], [8.6, h - 1.4], [7.2, h], [0, h], [0, h - 1.4], [7.5, h - 1.8], [7.5, -h + 1.8], [0, -h + 1.4]].map(([r, y]) => [mm(r), mm(y)]), 64), buoyM, [0, Y0 + h, 0], 'y', fall, true));
      const inside = put(disc('Жидкость в буйке', liquid(0xb9791c, 0.85), [0, Y0 + h * 0.62, 0], 7.2, LS * 0.6, 'y', fall));
      const dirt = put(add('Отложения', G.lathe([[8.6, -34], [10.6, -26], [10, -12], [11.2, 0], [9.8, 14], [10.8, 24], [8.6, 34]].map(([r, y]) => [mm(r), mm(y)]), 40), holds(M.rubber({ color: [0.13, 0.08, 0.04] })), [0, Y0 + 70, 0], 'y', fall));
      put(disc('Проушина буйка', whole, [0, TOP + 2, 0], 2.4, 5, 'y', fall));
      const linkG = new T.TorusGeometry(mm(2.1), mm(0.62), 8, 20).scale(0.8, 1.3, 1), chain = [];
      const links = 10, gap = (HY - 3 - TOP - 6) / (links - 1);
      for (let j = 0; j < links; j++) {
        const o = put(add('Цепочка подвески', linkG, nut, [0, TOP + 6 + j * gap, 0], 'y', fall));
        o.rotation.y = (j % 2) * (Math.PI / 2) + 0.4;
        chain.push(o);
      }
      // Гири для проверки: столько дисков, сколько нужно массы, по 0,2 кг
      const load = [];
      for (let j = 0; j < 14; j++) load.push(add('Гиря', G.disc(mm(11), mm(5.4), mm(0.6), 48), rodM, [0, TOP - 6 - j * 6, 0], 'y', fall));
      // Силы: вес буйка и выталкивающая сила
      const arrow = (color, dir) => {
        const m = new T.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.95 }), n = dir > 0 ? 'Выталкивающая сила' : 'Вес буйка',
          a = add(n, new T.CylinderGeometry(mm(1.8), mm(1.8), mm(1), 14).translate(0, mm(dir / 2), 0), m, [dir > 0 ? 31 : 40, 0, 0], 'y'),
          b = add(n, new T.ConeGeometry(mm(4.6), mm(10), 20).rotateX(dir > 0 ? 0 : Math.PI).translate(0, mm(dir * 5), 0), m, [dir > 0 ? 31 : 40, 0, 0], 'y');
        for (const o of [a, b]) o.userData.hidden = true;
        return (y, L, on) => {
          a.visible = b.visible = on && L > 0.5;
          a.scale.y = Math.max(0.01, L);
          a.userData.y = mm(y);
          b.userData.y = mm(y + dir * L);
        };
      };
      const lift = arrow(0x35c26b, 1), weight = arrow(0xff5a4f, -1);
      const twistMark = (inner) => {
        // Внутренний конец повёрнут на inner, наружный закреплён
        for (let i = 0; i <= N; i++) {
          const u = i / N, a = 0.9 + inner * (1 - u), x = mm(4 + u * 58);
          for (const k of [0, 1]) {
            const b = a + (k - 0.5) * 0.36;
            mPos.set([x, mm(3.25 * Math.sin(b)), mm(3.25 * Math.cos(b))], (i * 2 + k) * 3);
          }
        }
        markG.attributes.position.needsUpdate = true;
        markG.computeBoundingSphere();
      };
      info = {
        height: 0.53, center: -0.008, across: 0.02, spread: 1.42, rise: 0.012,
        calls: [
          ['Преобразователь', HX, HY + 30, 0, headOff],
          ['Чувствительный узел', 84, HY, ZT + 20, headOff, 'cut'],
          ['Торсионная трубка', 40, HY, ZT, armOff, 'cut'],
          ['Рычаг', 0, HY + 2, -8, up(20), 'cut', -1],
          ['Цепочка', 0, TOP + 26, 0, fall, 'cut'],
          ['Буёк', 6, Y0 + LS * 0.55, 4, fall, true],
          ['Колонка', RC, Y0 + 90, 0, up(0), 'whole'],
          ['Дренаж', 0, DY - 5, 8, up(-34)],
        ],
        loose: H.loose,
        cut(on) {
          headCut.set(on ? [H.plane] : null);
          armCut.set(on ? [[0, 0, -1, mm(ZT)]] : null);
        },
        key: (s) => [A9Model.hung(s).toFixed(4), s.fault, s.bench],
        update(s) {
          const angle = ((A9Model.twist(s) - A9Model.buoy.turn / 2) * ARM * Math.PI) / 180,
            tip = -ZT * Math.sin(angle);
          lever.rotation.x = angle;
          hub.rotation.x = angle; // ось детали уже повёрнута по z, поворот вокруг x идёт первым
          hub.quaternion.copy(Q([1, 0, 0], angle).multiply(Q([0, 0, 1], -Math.PI / 2)));
          rod.quaternion.copy(hub.quaternion);
          cam.rotation.x = angle;
          beam.rotation.z = -angle * 0.35;
          twistMark(angle);
          const broken = s.fault === 'chain', bench = s.bench !== null, y = broken ? -(Y0 - LOW - 2) : -tip;
          for (const o of hang) {
            o.userData.y = mm(y);
            o.visible = !bench;
          }
          // Оборванная цепочка: два звена остались на рычаге
          chain.forEach((o, j) => {
            o.visible = !bench || j > 1;
            if (broken && j > 7) o.userData.y = mm(-tip);
            else if (bench) o.userData.y = mm(-tip);
            else if (broken) o.userData.y = mm(y - j * gap * 0.55);
          });
          inside.visible = s.fault === 'leak' && !bench;
          dirt.visible = s.fault === 'dirt' && !bench;
          const n = bench ? Math.round(A9Model.hung(s) / 0.2) : 0;
          load.forEach((o, j) => {
            o.visible = j < n;
            o.userData.y = mm(-tip);
          });
          const on = !!s.pulse && !bench && !broken, wet = A9Model.clamp(s.hc / s.L);
          weight(Y0 + LS * 0.5, 62, on);
          lift(Y0 + 6, wet * 62 * (A9Model.buoy.V * A9Model.rho(s)) / 1000 / A9Model.buoy.m0 * 2, on);
        },
      };
    } else {
      // ═════════ AML9: поплавок с магнитом, указатель с пластинами, зонд преобразователя, сигнализаторы
      disc('Верхняя заглушка', steel, [0, HIGH + 3, 0], RC, 6, 'y', up(40));
      disc('Верхняя заглушка', steel, [0, HIGH + 8, 0], 9, 6, 'y', up(40), false, 0, 6);
      lathe('Ворот колонки', steel, [0, 0, 0], [[RI, LOW + 26], [RC, LOW + 26], [23, LOW + 6], [23, LOW], [RI, LOW]], up(0));
      const lowOff = up(-26);
      disc('Фланец колонки', steel, [0, LOW - 5.5, 0], 36, 11, 'y', up(0), false, RI);
      disc('Прокладка фланца', black, [0, LOW - 12, 0], 24, 2, 'y', up(-10), false, RI);
      disc('Глухой фланец', steel, [0, LOW - 18.5, 0], 36, 11, 'y', lowOff);
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) * Math.PI) / 4, x = 29.5 * Math.sin(a), z = 29.5 * Math.cos(a);
        add('Шпилька', new T.CylinderGeometry(mm(2.6), mm(2.6), mm(48), 14), dark, [x, LOW - 12, z], 'y', lowOff);
        for (const y of [LOW + 3.4, LOW - 27.4]) add('Гайка шпильки', G.disc(mm(5), mm(6), mm(0.5), 6), steel, [x, y, z], 'y', y > LOW ? up(16) : up(-44));
      }
      // Поплавок: магнит в верхней части, на уровне жидкости
      const floatOff = [22, 0, 34],
        titan = M.titanium(),
        shell = add('Поплавок', G.lathe([[0, -36], [6, -35], [10.4, -30], [10.4, 6], [6, 11], [0, 12], [0, 10.8], [5.6, 9.8], [9.3, 5.4], [9.3, -29.4], [5.6, -33.8], [0, -34.8]].map(([r, y]) => [mm(r), mm(y)]), 64), titan, [0, 0, 0], 'y', floatOff, true),
        south = add('Магнит поплавка', G.disc(mm(9), mm(4), mm(0.3), 48, mm(4)), holds(M.paint({ color: 0x2f62c8 })), [0, -2.2, 0], 'y', floatOff),
        north = add('Магнит поплавка', G.disc(mm(9), mm(4), mm(0.3), 48, mm(4)), holds(M.paint({ color: 0xd23b34 })), [0, 2, 0], 'y', floatOff),
        water = disc('Жидкость в поплавке', liquid(0xb9791c, 0.85), [0, -16, 0], 9, 26, 'y', floatOff),
        dirt = add('Отложения', G.lathe([[9.8, -14], [13.1, -9], [12.4, 0], [13.1, 8], [9.8, 13]].map(([r, y]) => [mm(r), mm(y)]), 40), holds(M.rubber({ color: [0.13, 0.08, 0.04] })), [0, -12, 0], 'y', up(0));
      const float = [shell, south, north, water, dirt];
      for (const o of float) o.userData.base = o.position.y;
      // Указатель: линейка в сантиметрах и 80 пластин по 10 мм
      const front = [0, 0, 46], alu = holds(M.aluminium()), IX = -13;
      box('Корпус указателя', alu, [IX, Y0 + LS / 2 + 4, 17], 36, LS + 26, 4, 0.8, front);
      const cv = document.createElement('canvas'), W = 160, HH = 2048;
      cv.width = W;
      cv.height = HH;
      const x = cv.getContext('2d'), py = (mmv) => HH - ((sy(mmv) + 4) / (LS + 8)) * HH;
      x.fillStyle = '#e3e6e4';
      x.fillRect(0, 0, W, HH);
      for (let v = 0; v <= spec.L; v += 10) {
        const big = v % 100 === 0, half = v % 50 === 0, y = py(v);
        x.fillStyle = big ? '#c01820' : '#2a3238';
        x.fillRect(W - (big ? 160 : half ? 74 : 46), y - (big ? 2 : 1.2), 160, big ? 4 : 2.4);
        if (big) {
          x.fillStyle = '#c01820';
          x.font = '700 74px Arial';
          x.fillText(String(v / 10), 8, v === spec.L ? y + 62 : y - 10);
        }
      }
      const ruler = new T.CanvasTexture(cv);
      ruler.colorSpace = T.SRGBColorSpace;
      ruler.anisotropy = 8;
      add('Линейка', new T.PlaneGeometry(mm(19), mm(LS + 8)), new T.MeshStandardMaterial({ map: ruler, roughness: 0.4, metalness: 0.2 }), [IX - 7.5, Y0 + LS / 2, 19.2], 'y', front);
      const FN = spec.L / spec.step, FH = LS / FN, FW = 5.2, FT = 0.95,
        flagG = new T.BufferGeometry(), fp = new Float32Array(FN * 24 * 3), fn = new Float32Array(FN * 24 * 3), fc = new Float32Array(FN * 24 * 3), fi = [];
      const sides = [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]], tint = { red: new T.Color(0xd11a22), white: new T.Color(0xfff3dc), grey: new T.Color(0x6c7478) },
        half = [FW, FH / 2 - 0.12, FT],
        corners = sides.map((n) => {
          const k = n.findIndex(Boolean), [u, v] = [0, 1, 2].filter((j) => j !== k), s = n[k];
          return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, r]) => { const c = [0, 0, 0]; c[k] = s * half[k]; c[u] = p * half[u]; c[v] = r * half[v]; return c; });
        });
      for (let i = 0; i < FN; i++)
        sides.forEach((n, f) => {
          const b = i * 24 + f * 4, t = f === 0 ? tint.red : f === 1 ? tint.white : tint.grey;
          for (let j = 0; j < 4; j++) fc.set([t.r, t.g, t.b], (b + j) * 3);
          fi.push(b, b + 1, b + 2, b, b + 2, b + 3);
        });
      flagG.setAttribute('position', new T.BufferAttribute(fp, 3));
      flagG.setAttribute('normal', new T.BufferAttribute(fn, 3));
      flagG.setAttribute('color', new T.BufferAttribute(fc, 3));
      flagG.setIndex(fi);
      // Пластина i повёрнута на угол a вокруг своей оси: 0 — красной стороной к зрителю
      const angle = new Float32Array(FN).fill(-9);
      function flag(i, a) {
        angle[i] = a;
        const C = Math.cos(a), S = Math.sin(a), y0 = Y0 + (i + 0.5) * FH;
        sides.forEach((n, f) => {
          for (let j = 0; j < 4; j++) {
            const [px, y, z] = corners[f][j], k = (i * 24 + f * 4 + j) * 3;
            fp.set([mm(px), mm(y0 + y * C - z * S), mm(y * S + z * C)], k);
            fn.set([n[0], n[1] * C - n[2] * S, n[1] * S + n[2] * C], k);
          }
        });
      }
      const flagM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.55, side: T.DoubleSide });
      add('Пластины указателя', flagG, flagM, [IX + 10.5, 0, 20.4], 'y', front).frustumCulled = false;
      box('Стекло указателя', M.glass({ transmission: 0, opacity: 0.05, clippingPlanes: null }), [IX + 10.5, Y0 + LS / 2, 22.4], 13, LS + 6, 0.8, 0.2, front, true);
      box('Корпус указателя', alu, [IX, TOP + 13.4, 19], 36, 9, 6, 0.8, front);
      for (const y of [Y0 + 20, TOP - 20]) disc('Хомут указателя', whole, [0, y, 0], RC + 1.2, 5, 'y', up(0), false, RC);
      // Зонд преобразователя: труба рядом с колонкой, хомуты, корпус сверху
      const PX = 24, PZ = -4, probeOff = [44, 0, 0], PT = TOP + 38, PB = Y0 - 14,
        probeCut = ownCut([new T.Plane(new T.Vector3(0, 0, -1), 1e5)]), pSteel = probeCut.wrap(M.stainless());
      disc('Зонд преобразователя', pSteel, [PX, (PT + PB) / 2, PZ], 4.4, PT - PB, 'y', probeOff, true, 3.7);
      disc('Зонд преобразователя', pSteel, [PX, PB - 1, PZ], 4.4, 3, 'y', probeOff, true);
      disc('Зонд преобразователя', pSteel, [PX, PT + 5, PZ], 7.4, 8, 'y', probeOff, true, 3.7);
      disc('Гайка зонда', whole, [PX, PT - 2.6, PZ], 9, 7, 'y', probeOff, false, 4.4, 6);
      for (const y of [Y0 + 58, TOP - 58]) {
        disc('Хомут зонда', whole, [0, y, 0], RC + 1.3, 6, 'y', up(0), false, RC);
        box('Хомут зонда', whole, [18, y, PZ + 5.4], 18, 6, 1.4, 0.3, probeOff);
        disc('Хомут зонда', whole, [PX, y, PZ], 6, 6, 'y', probeOff, false, 4.6);
      }
      const n0 = parts().length;
      disc('Волновод MST', holds(M.gold()), [PX, Y0 + LS / 2 + 6, PZ], 0.55, LS + 34, 'y', probeOff);
      disc('Демпфер волновода', holds(M.rubber()), [PX, PB + 6, PZ], 2.8, 9, 'y', probeOff);
      disc('Приёмная катушка', holds(M.copper()), [PX, PT - 14, PZ], 2.9, 12, 'y', probeOff, false, 0.8);
      const mst = parts().slice(n0).map((p) => p.obj), n1 = parts().length;
      {
        const s = document.createElement('canvas');
        s.width = 64;
        s.height = 2048;
        const q = s.getContext('2d');
        q.fillStyle = '#1e7a4a';
        q.fillRect(0, 0, 64, 2048);
        for (let i = 0; i <= FN; i++) {
          const y = 2030 - (i / FN) * 2012;
          q.fillStyle = '#d6ecf0';
          q.fillRect(6, y - 4, 30, 6);
          q.fillStyle = '#8b8f92';
          q.fillRect(2, y - 2, 6, 2);
          q.fillRect(34, y - 2, 6, 2);
          q.fillStyle = '#c9a36a';
          q.fillRect(46, y - 9, 10, 14);
          q.fillStyle = '#7a2f22';
          q.fillRect(46, y - 5, 10, 2);
        }
        const map = new T.CanvasTexture(s);
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 8;
        add('Герконы MLT с резисторами', new T.BoxGeometry(mm(6), mm(LS + 4), mm(0.8)), new T.MeshStandardMaterial({ map, roughness: 0.6 }), [PX, Y0 + LS / 2, PZ], 'y', probeOff);
      }
      const mlt = parts().slice(n1).map((p) => p.obj),
        glow = (color, o = 0.95) => new T.MeshBasicMaterial({ color, transparent: true, opacity: o, toneMapped: false, depthTest: false }),
        reed = add('Замкнутый геркон', new T.BoxGeometry(mm(6.6), mm(2.4), mm(1.4)), glow(0xffe14a), [PX, 0, PZ + 0.2], 'y', probeOff);
      const wave = (n, color, r) => {
          const o = add(n, new T.TorusGeometry(mm(r), mm(1), 10, 32), glow(color), [PX, 0, PZ], 'y', probeOff);
          o.rotation.x = Math.PI / 2;
          o.renderOrder = 5;
          o.userData.hidden = true;
          return o;
        },
        shot = wave('Импульс тока', 0xffa02e, 6.6),
        echo = wave('Ультразвуковая волна', 0x35e0c8, 7.6),
        field = [9, 13].map((r) => {
          const o = add('Поле магнита', new T.TorusGeometry(mm(r), mm(0.5), 8, 40), glow(0xff6f61, 0.7), [r - 0.5 + 6, 0, 0], 'y', floatOff);
          o.userData.hidden = true;
          return o;
        });
      // Герконовые сигнализаторы GLS слева от колонки
      for (const [n, at] of [['Сигнализатор верхнего предела', 0.9], ['Сигнализатор нижнего предела', 0.1]]) {
        const y = Y0 + at * LS, off = [-34, 0, 0], body = holds(M.paint({ color: 0xc9ced1, roughness: 0.42 }));
        box(n, body, [-45, y, 0], 16, 15, 14, 2, off);
        box(n, holds(M.paint({ color: RED, roughness: 0.4 })), [-54, y, 0], 3, 15, 14, 1, off);
        box(n, whole, [-26, y, 0], 22, 5, 3, 0.4, off);
        disc(n, whole, [0, y, 0], RC + 1.3, 5, 'y', up(0), false, RC);
        disc(n, cord, [-46, y - 10, 0], 3.2, 6, 'y', off);
      }
      // Корпус: горловина вниз, соосна зонду. От катушки или платы герконов провода идут через неё к плате
      const YAW = -0.55, H = head([PX - 8 * Math.sin(YAW), PT + 41.2, PZ - 8 * Math.cos(YAW)], YAW, 'y', probeOff, probeCut.wrap(M.paint({ color: WHITE, roughness: 0.4 })), [
        { name: 'Провода катушки', start: (j) => [[PX + j * 1.1, PT - 9, PZ + 1], [PX + j * 0.9, PT - 4, PZ + 1], [PX + j * 0.8, PT + 1, PZ], [PX + j * 0.8, PT + 6, PZ]] },
        { name: 'Провода герконов', start: (j) => [[PX + j * 1.2, Y0 + LS + 1, PZ + 0.6], [PX + j * 0.9, Y0 + LS + 12, PZ + 0.8], [PX + j * 0.8, PT - 6, PZ], [PX + j * 0.8, PT + 6, PZ]] },
      ]);
      mst.push(H.sense[0].obj);
      mlt.push(H.sense[1].obj);
      info = {
        height: 0.53, center: -0.022, across: -0.05, spread: 1.42, rise: 0.02,
        calls: [
          ['Преобразователь', PX + 20, PT + 60, 20, probeOff],
          ['Указатель', IX, Y0 + LS * 0.55, 20, front, 'whole', -1],
          ['Поплавок с магнитом', 6, 0, 4, floatOff, 'cut', 0],
          ['Зонд', PX, Y0 + 90, PZ, probeOff],
          ['Сигнализатор ВПИ', -45, Y0 + 0.9 * LS, 8, [-34, 0, 0], false, -1],
          ['Сигнализатор НПИ', -45, Y0 + 0.1 * LS, 8, [-34, 0, 0], false, -1],
          ['Дренаж', 0, DY - 5, 8, up(-34)],
        ],
        loose: H.loose,
        cut(on) {
          headCut.set(on ? [H.plane] : null);
          probeCut.set(on ? [[0, 0, -1, mm(PZ)]] : null);
        },
        key: (s) => [s.float.toFixed(2), s.probe, s.fault, s.flags.map(Number).join(''), turning, s.pulse ? performance.now() : 0],
        update(s) {
          const y = Y0 + sy(s.float), good = s.fault !== 'magnet';
          for (const o of float) o.userData.y = mm(y);
          info.calls[2][2] = y;
          water.visible = s.fault === 'sunk';
          dirt.visible = s.fault === 'stick';
          south.material.color.set(good ? 0x2f62c8 : 0x7a7f83);
          north.material.color.set(good ? 0xd23b34 : 0x8a8f93);
          // Пластины доворачиваются за несколько кадров
          let busy = 0;
          s.flags.forEach((on, i) => {
            const to = on ? 0 : Math.PI, was = angle[i];
            if (was === to) return;
            const next = was < -1 || document.hidden ? to : was + Math.max(-0.5, Math.min(0.5, to - was));
            flag(i, next);
            busy += next !== to;
          });
          turning = busy ? turning + 1 : 0;
          flagG.attributes.position.needsUpdate = flagG.attributes.normal.needsUpdate = true;
          const mag = s.probe === 'mst';
          for (const o of mst) o.visible = mag;
          for (const o of mlt) o.visible = !mag;
          reed.visible = !mag && good;
          reed.userData.y = mm(Y0 + sy(Math.round(s.float / 10) * 10));
          const on = !!s.pulse;
          for (const o of field) {
            o.visible = on && good;
            o.userData.y = mm(y);
          }
          shot.visible = echo.visible = on && mag;
          if (shot.visible) {
            // Импульс тока идёт почти мгновенно, волна — в тысячи раз медленнее; здесь оба замедлены
            const u = (performance.now() / 2400) % 1, start = PT - 14;
            shot.visible = u < 0.25;
            echo.visible = u >= 0.25 && good;
            shot.userData.y = mm(start + (y - start) * (u / 0.25));
            echo.userData.y = mm(y + (start - y) * ((u - 0.25) / 0.75));
          }
        },
      };
      let turning = 0;
      for (let i = 0; i < FN; i++) flag(i, 0);
      flagG.computeBoundingSphere();
    }

    let color = '', filled = '', inCol = '', cutaway = false, apart = false, screen = '';
    return {
      ...info, side: -1, elevation: 0.12,
      azimuth: (st) => (st.explode ? 0.5 : st.cut ? (aml ? 0.42 : 0.72) : 0.3),
      modes(st) {
        cutaway = st.cut;
        apart = st.explode;
        info.cut(st.cut);
      },
      dismantle: () => A9Razbor[kind]({ id: kind, parts: parts(), HY, TOP, HIGH, loose: info.loose }),
      key: (s) => [s.h.toFixed(2), s.hc.toFixed(2), s.product, JSON.stringify(A9Lcd.of(s)), s.view === ' ', !!s.pulse, ...Object.values(s.valves).map((v) => v.u.toFixed(3)), ...info.key(s)].join(),
      update(s) {
        if (color !== s.product) {
          color = s.product;
          const [a, b] = colors[color];
          for (const m of [tankM, colM]) m.color.set(a);
          for (const m of [tankTop, colTop]) m.color.set(b);
        }
        const a = s.h.toFixed(2);
        if (a !== filled) {
          filled = a;
          tankFluid.set(LevelTank.fill(tankForm, Y0 + sy(s.h) - BASE, { az: AZ, side: -1 }));
        }
        const b = s.hc.toFixed(2) + cutaway;
        if (b !== inCol) {
          inCol = b;
          colFluid.set(LevelTank.fill(colForm, Math.max(1, Y0 + sy(s.hc) - LOW), { side: -1, cut: cutaway }));
        }
        for (const k of ['low', 'up']) {
          const spin = Q([0, 0, 1], s.valves[k].u * Math.PI * 4);
          for (const o of knobs[k]) o.quaternion.copy(spin).multiply(Q([0, 0, 1], o.userData.spoke || 0));
        }
        knobs.drain[0].quaternion.copy(Q([0, 0, 1], s.valves.drain.u * (Math.PI / 2)));
        info.update(apart ? { ...s, pulse: false } : s);
        const v = s.view === ' ' ? null : A9Lcd.of(s), now = JSON.stringify(v);
        if (now !== screen) {
          screen = now;
          A9Lcd.paint(lcdCtx, 384, 224, kind, v);
          lcdMap.needsUpdate = true;
        }
        return true;
      },
      shift: (p) => p.obj.userData.y || 0,
    };
  };
  return { build };
})();
