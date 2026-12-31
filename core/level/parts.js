// Трёхмерная сцена уровнемера для HartView: вскрытый резервуар, стержневой зонд, головка.
// Миллиметры чертежа, высота резервуара сжата: 3 м показаны как 300 мм. Форма деталей типовая.
const LevelParts = (() => {
  const BOT = -200,
    SCALE = 100, // мм сцены на метр
    TOP = BOT + 300; // привалочная плоскость фланца
  // Меши продукта: боковая поверхность и зеркало. Форму считает LevelTank.fill
  function product({ T, add, mm }, liquidM, topM, at = [0, BOT, 0]) {
    const geo = ({ pos, idx }) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos.map(mm), 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      },
      // Участки склеены в один меш, нормали каждого посчитаны отдельно
      join = (list) => {
        const pos = [], nor = [], idx = [];
        for (const q of list) {
          const g = geo(q), n = pos.length / 3;
          for (const v of g.attributes.position.array) pos.push(v);
          for (const v of g.attributes.normal.array) nor.push(v);
          for (const i of q.idx) idx.push(i + n);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setIndex(idx);
        return g;
      },
      // Объект геометрии прежний: подсветка выбранной детали держит ссылку на него
      swap = (o, g) => {
        o.geometry.dispose();
        o.geometry.copy(g);
        o.geometry.computeBoundingSphere();
      },
      body = add('Продукт', new T.BufferGeometry(), liquidM, at),
      top = add('Поверхность продукта', new T.BufferGeometry(), topM, at);
    body.renderOrder = 1;
    top.renderOrder = 2;
    return {
      set(f) {
        swap(body, join(f.body));
        swap(top, geo(f.top));
      },
      put(o, q) {
        o.userData.y = mm(BOT);
        swap(o, geo(q));
      },
    };
  }
  // Литое тело из bodies.js (создают скрипты tools/bodies): [вершин, индексов, base64], вершины 1/50 мм
  function cast(T, [n, , blob]) {
    const raw = Uint8Array.from(atob(blob), (v) => v.charCodeAt(0)).buffer,
      g = new T.BufferGeometry(), pos = Float32Array.from(new Int16Array(raw, 0, n * 3), (v) => v / 50000), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) uv.set([(pos[3 * i] + pos[3 * i + 1] * 0.6) / 0.06, (pos[3 * i + 2] + pos[3 * i + 1] * 0.8) / 0.06], 2 * i);
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(new Uint16Array(raw.slice(n * 6)), 1));
    g.computeVertexNormals();
    return g;
  }
  function build(kind) {
    const tek = kind === 'tekflex';
    if (!tek && typeof Level5300 !== 'undefined') return Level5300.build;
    return (c) => {
      const { T, M, G, mm, add, disc, box, lathe, bolts, mount, kit, textPlate } = c;
      const steel = M.stainless(),
        dark = M.steelDark(),
        black = M.rubber(),
        shellM = M.stainless({ color: [0.6, 0.66, 0.71], roughness: 0.34 }),
        paint = M.paint({ color: tek ? 0xa7b0b7 : 0x186bc3 }),
        rim = M.paint({ color: tek ? 0x7c868e : 0x215698 }),
        ptfe = M.ceramic(),
        gold = M.brass();
      shellM.side = T.DoubleSide;
      // Резервуар с вырезом к камере
      const { FACE, OPEN, tank, fill } = LevelTank,
        form = tank(20, 24),
        AZ = 0.42, // середина выреза: четверть разреза целиком попадает в него
        from = AZ + OPEN,
        len = Math.PI * 2 - 2 * OPEN,
        wall = form.wall.map(([r, y]) => [r, BOT + y]);
      add('Резервуар', G.lathe(wall.map(([x, y]) => [mm(x), mm(y)]), 72, { phi0: from, phiLen: len }), shellM, [0, 0, 0], 'y', [0, 0, 0], true);
      const face = new T.Shape(wall.map(([x, y]) => new T.Vector2(mm(x), mm(y)))),
        cutM = new T.MeshBasicMaterial({ color: new T.Color(MachineKit.WALL).multiplyScalar(0.86), toneMapped: false, side: T.DoubleSide });
      for (const a of [from, from + len]) add('Срез стенки', new T.ShapeGeometry(face), cutM, [0, 0, 0], 'y', [0, 0, 0], true).rotation.y = a - Math.PI / 2;
      for (const a of [2.2, 4, 5.8]) {
        const x = 78 * Math.sin(a), z = 78 * Math.cos(a);
        disc('Опора резервуара', dark, [x, BOT - 32, z], 6, 40, 'y');
        disc('Пята опоры', dark, [x, BOT - 53, z], 12, 4, 'y');
      }
      // Продукт
      const liquidM = new T.MeshStandardMaterial({ color: 0x2f8fe0, transparent: true, opacity: 0.6, roughness: 0.12, metalness: 0, depthWrite: false }),
        topM = new T.MeshStandardMaterial({ color: 0x9bd4ff, transparent: true, opacity: 0.75, roughness: 0.08, side: T.DoubleSide }),
        body = product(c, liquidM, topM);
      // Патрубок и фланцы
      const pipe = FACE - 11 - form.lip;
      disc('Патрубок', steel, [0, TOP - 11 - pipe / 2, 0], 24, pipe, 'y', [0, 0, 0], false, 20);
      disc('Фланец резервуара', steel, [0, TOP - 6, 0], 46, 11, 'y', [0, 0, 0], false, 20);
      const up = [0, 46, 0];
      disc('Прокладка', black, [0, TOP - 0.2, 0], 33, 1.4, 'y', [0, 14, 0], false, 12);
      disc('Фланец уровнемера', steel, [0, TOP + 6, 0], 46, 11, 'y', up, false, 6);
      bolts([0, TOP + 11.5, 0], 8, 37, 5, 6, 'y', [0, 66, 0]);
      // Зонд
      const rod = [0, 22, 0];
      disc('Изолятор зонда', ptfe, [0, TOP + 2, 0], 6, 30, 'y', up, false, 3.2);
      const probe = disc('Стержневой зонд', steel, [0, TOP - 145, 0], 3.2, 290, 'y', rod);
      disc('Гайка зонда', gold, [0, TOP - 17, 0], 6.5, 8, 'y', rod, false, 3.2, 6);
      disc('Центрирующий диск', ptfe, [0, BOT + 14, 0], 17, 4, 'y', rod, false, 3.4);
      const beam = box('Выступ патрубка', rim, [16, TOP - 45, 0], 22, 10, 26, 1.5, [0, 0, 0]);
      // Импульс и отражение
      const ringM = (color) => new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, toneMapped: false }),
        pulse = add('Зондирующий импульс', new T.TorusGeometry(mm(12), mm(2.2), 12, 40), ringM(0xffb03a), [0, 0, 0], 'z'),
        echo = add('Отражённый импульс', new T.TorusGeometry(mm(9), mm(1.8), 12, 40), ringM(0x4affd5), [0, 0, 0], 'z');
      // Головка: горловина, двухкамерный корпус, плата, клеммы
      const HY = TOP + 92,
        head = [0, 96, 0];
      lathe('Технологический адаптер', steel, [0, 0, 0], [[4, TOP + 12], [22, TOP + 12], [22, TOP + 24], [15, TOP + 30], [15, TOP + 40], [4, TOP + 40]], [0, 58, 0], true);
      const keep = (m) => c.whole(m),
        brass = keep(M.brass()), white = keep(M.ceramic()), post = keep(M.stainless()), jacket = keep(M.rubber());
      // Связь зонда с платой: проводник в изоляторе, СВЧ-разъём, коаксиальный кабель через горловину
      disc('СВЧ-ввод', brass, [0, TOP + 26, 0], 1.3, 36, 'y', [0, 58, 0]);
      disc('Изолятор СВЧ-ввода', ptfe, [0, TOP + 28.5, 0], 3.9, 23, 'y', [0, 58, 0], false, 1.4);
      disc('СВЧ-разъём', brass, [0, TOP + 41.4, 0], 4.4, 3, 'y', [0, 58, 0], false, 0, 6);
      disc('СВЧ-разъём', brass, [0, TOP + 45, 0], 2.8, 5, 'y', [0, 58, 0]);
      const cup = (name, m, pts, z, off, back) => {
        const q = lathe(name, m, [0, HY, z], pts, off, true);
        q.rotation.x = back ? -Math.PI / 2 : Math.PI / 2;
        return q;
      };
      add('Корпус электроники', cast(T, LevelBodies.tekflex), paint, [0, HY, 0], 'y', head, true);
      const front = [0, 96, 92],
        rear = [0, 96, -86];
      cup('Крышка со стеклом', paint, [[28, 54], [43, 54], [45, 52], [45, 35.5], [37.5, 35.5], [37.5, 48], [28, 48]], 0, front);
      disc('Стекло', M.glass({ transmission: 0, opacity: 0.16 }), [0, HY, 50.5], 29, 2, 'z', front, true);
      disc('Кольцо', rim, [0, HY, 54.6], 43, 2, 'z', front, true, 28.5);
      cup('Крышка клемм', paint, [[0, 52], [43, 52], [45, 50], [45, 35.5], [37.5, 35.5], [37.5, 46], [0, 46]], 0, rear, true);
      for (const n of [-1, 1]) {
        disc('Кабельный ввод', paint, [n * 46, HY - 2, -20], 11, 18, 'x', head, true, 7);
        disc('Гайка ввода', steel, [n * 58, HY - 2, -20], 9.5, 8, 'x', [n * 20, 96, 0], true, n < 0 ? 4 : 0, 6);
      }
      disc('Кабель петли', black, [-76, HY - 2, -20], 4, 30, 'x', [-20, 96, 0]);
      const b = MachineKit.board({ r: 33, seed: tek ? 71 : 57, px: 20, traces: 90, name: 'Плата электроники', outline: (() => {
        // Снизу край срезан: там проходит кабель зонда
        const o = new T.Shape(), a = Math.asin(28 / 33);
        o.absarc(0, 0, 33, -a, Math.PI + a);
        o.closePath();
        return o;
      })() });
      b.qfp(-9, 6, { size: 11, n: 13, label: ['MCU', '32 бит'] })
        .qfp(12, 11, { size: 8, n: 9, label: ['ASIC', 'TDR'] })
        .soic(11, -5, { n: 16, h: 6, label: ['HART', 'МОДЕМ'] })
        .soic(-15, -11, { n: 8, label: ['ЦАП', '4–20'] })
        .soic(-1, -11.6, { n: 8, label: 'EEPROM' })
        .cyl(0, -21, 2.6, 3.4, 0xe9bd57, { metal: true })
        .ffc(16, -20, 6, { rot: 180 })
        .cyl(-6, 26, 1.5, 1, 0xd8b659, { metal: true })
        .cyl(6, 26, 1.5, 1, 0xd8b659, { metal: true })
        .cyl(0, 26, 1.5, 1, 0xd8b659, { metal: true })
        .crystal(-9, 19, { label: '16.000' })
        .elcap(21, -2, { r: 3.4, h: 7, label: '47 µF' })
        .fill(22);
      mount(b.build(), [0, HY, 10], [0, 96, 40]);
      const slot = (name, x, z, off, back) => (lathe(name, steel, [x, HY, z], [[0, -6], [1.3, -6], [1.3, 0], [2.6, 0], [2.6, 1.6], [0, 1.6]], off).rotation.x = back ? -Math.PI / 2 : Math.PI / 2);
      for (const x of [-28, 28]) {
        slot('Винт платы', x, 10.8, [0, 96, 50]);
        disc('Стойка платы', post, [x, HY, 5.1], 2.4, 8.2, 'z', head, false, 0, 6);
      }
      // Проходные контакты в изоляторах: питание и сигнал между клеммами и платой
      for (const x of [-6, 0, 6]) {
        disc('Проходные контакты', brass, [x, HY + 26, 0.5], 0.8, 24, 'z', head);
        disc('Проходные контакты', white, [x, HY + 26, -2], 2, 7, 'z', head);
      }
      // Кабель зонда: на плате, снят с платы и висит из горловины
      const coax = LevelRazbor.flex([
        [[0, TOP + 47, 0], [0, TOP + 49.5, 2.2], [0, HY - 38, 6.4], [0, HY - 33, 7.6], [0, HY - 30.6, 13], [0, HY - 26.4, 18.4], [0, HY - 22, 18], [0, HY - 21, 14.4]],
        [[0, TOP + 47, 0], [0, TOP + 49.5, 2.2], [0, HY - 38, 6.4], [0, HY - 33, 8.4], [0, HY - 31.6, 13], [0, HY - 31, 18], [0, HY - 30.6, 23], [0, HY - 30.2, 27]],
      ].map((p) => [[p, 1.25, jacket], [p.slice(-2), 2, brass]]));
      coax.obj.name = 'Коаксиальный кабель';
      mount(coax.obj, [0, 0, 0], [0, 78, 0]);
      const t = kit({ r: 32, t: 5, color: 'black', px: 20, name: 'Клеммный блок' });
      t.terminal(0, 3, 2, { pitch: 12, depth: 14, z: 10, color: 0x2b3338 })
        .text(-6, 15, '+', 5)
        .text(6, 15, '−', 5)
        .text(0, 21, '4–20 мА', 3.6);
      mount(t.build(), [0, HY, -14], [0, 96, -44], [0, Math.PI, 0]);
      for (const x of [-26, 26]) {
        slot('Винт клеммного блока', x, -16.5, [0, 96, -54], true);
        disc('Стойка клеммного блока', post, [x, HY, -8.2], 2.4, 6.6, 'z', head, false, 0, 6);
      }
      // Жилы от ввода к клеммам: на месте, отведены от клемм, вытянуты вслед за кабелем
      const cores = [[0xd3382c, 6, 1.2], [0x262b33, -6, -1.2]].map(([color, x, dy]) => [M.plastic({ color, roughness: 0.45 }), x, HY - 2 + dy]),
        core = (x, y, d) => [[-62, y, -20], [-44, y, -20], [-36, y - 2, -24 - d], [-26, y - 9, -31 - d], [x - 8, HY - 13, -33 - d], [x, HY - 11, -30 - d], [x, HY - 5, -23 - d]],
        trail = (y) => [0, 5, 10, 15, 20, 26, 32].map((q) => [q - 62, y, -20]),
        wires = LevelRazbor.flex([0, 6, null].map((d) => cores.map(([mat, x, y]) => [d === null ? trail(y) : core(x, y, d), 1.1, mat])));
      wires.obj.name = 'Жилы кабеля';
      mount(wires.obj, [0, 0, 0], [-10, 96, -44]);
      const lcdAt = [0, 96, 66];
      disc('Рамка индикатора', M.plastic({ color: 0x14181b }), [0, HY, 33], 31, 9, 'z', lcdAt, true);
      const lcd = textPlate([0, HY + (tek ? 7 : 0), 38], 42, tek ? 20 : 25, lcdAt, true);
      Object.assign(c.parts().at(-1).obj.material, { clippingPlanes: paint.clippingPlanes, clipIntersection: true });
      if (tek) for (let j = 0; j < 4; j++) disc('Кнопка индикатора', dark, [-16.5 + j * 11, HY - 13, 38.6], 4, 2, 'z', lcdAt);
      // Шлейф индикатора: пристёгнут, отстёгнут
      box('Рамка индикатора', keep(M.plastic({ color: 0xd8d3c2 })), [16, HY - 23, 27.6], 11, 4.4, 1.8, 0.3, lcdAt, true);
      const strip = keep(M.plastic({ color: 0x9aa3a8 })),
        tape = LevelRazbor.flex([
          [[-22, 12], [-24.6, 12.8], [-26.4, 16], [-27.4, 20.5], [-26.6, 25], [-24.4, 27.4]],
          [[-22, 12], [-24.6, 12.8], [-26.6, 16], [-28, 20.5], [-28.6, 26], [-28.4, 31]],
        ].map((p) => [[p.map(([y, z]) => [0, y, z]), 0.34, strip, 11]]));
      tape.obj.name = 'Шлейф индикатора';
      mount(tape.obj, [16, HY, 0], [0, 96, 50]);
      let color = '',
        filled = '',
        cutaway = false;
      return {
        height: 0.6, center: -0.018, spread: 1.26, rise: 0.055, side: -1,
        azimuth: (st) => (st.explode ? 0.62 : 0.37),
        calls: [
          ['Электроника', 0, HY + 14, 44, head],
          ['Привалочная плоскость', 40, TOP, 20, [0, 0, 0]],
          ['Зонд', 0, TOP - 90, 0, rod],
          ['Конец зонда', 0, BOT + 12, 0, rod],
        ],
        dismantle: () => LevelRazbor.tekflex({ id: 'tekflex', parts: c.parts(), az: 0.37, HY, loose: { wires: wires.set, tape: tape.set, coax: coax.set } }),
        modes: (st) => (cutaway = st.cut),
        key: (s) => [s.level.toFixed(3), s.product, !!s.obstacle, s.noProbe, s.view, s.r?.status, s.pulse ? performance.now() : 0].join(),
        update(s) {
          const size = s.level.toFixed(3) + cutaway;
          if (size !== filled) {
            filled = size;
            body.set(fill(form, s.level * SCALE, { az: AZ, side: -1, cut: cutaway }));
          }
          if (color !== s.product) {
            color = s.product;
            liquidM.color.set({ water: 0x2f8fe0, acid: 0x53c9b2, oil: 0xb9791c }[color]);
            topM.color.set({ water: 0x9bd4ff, acid: 0xb6f3e6, oil: 0xf0bf62 }[color]);
          }
          beam.visible = !!s.obstacle;
          probe.visible = !s.noProbe;
          pulse.visible = echo.visible = !!s.pulse && !s.noProbe;
          if (pulse.visible) {
            const hit = s.r?.hit ? Math.min(2.9, s.r.hit.d) : 2.9,
              u = (performance.now() / 1600) % 1,
              d = hit * (u < 0.5 ? 2 * u : 2 - 2 * u);
            pulse.visible = u < 0.5;
            echo.visible = u >= 0.5;
            pulse.userData.y = echo.userData.y = mm(TOP - d * SCALE);
          }
          const [a, b] = (s.view || '— ').split('|');
          lcd(a, b || '');
          return true;
        },
        shift: (p) => p.obj.userData.y || 0,
      };
    };
  }
  return { build, product, cast };
})();
