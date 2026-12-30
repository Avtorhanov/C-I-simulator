/*
3D теплового расходомера Proline t-mass I 300: преобразователь с двумя отсеками, датчик в трубе DN150, газ. Глобал FlowParts,
нужны THREE, MachineKit, FlowBodies (core/flow/bodies.js, создаёт tools/bodies/TMASS.py), FlowModel и FlowMenu.

 FlowParts.build — builder для HartView. Ждёт состояние FlowModel и поля стенда: s.lid (крышка снята, держатель дисплея висит на краю),
   s.flap (открыта крышка клемм), s.near (кадр на преобразователе), s.hmi (меню дисплея).
 FlowParts.find(o => условие) — узлы сцены: o.userData.pin === '26', o.userData.wire === 'loop'.
 FlowParts.PINS — точки клемм, мм в осях корпуса: {'1': [x, y, z], …}.
События с холста: flow:lid, flow:flap, flow:wp, flow:key (detail '-', '+', 'E').

Форма — РЭ BA01993D, с. 14, 38–39, 57, 133, 149 и фото на обложке. Глубина врезки 155,5 мм: 0,3·150 + 4,5 + 106 (с. 21).
Условно: платы в отсеке электроники и шлейфы между модулями, размеры деталей, цвет жил. Логотипов и серийных номеров нет намеренно.
*/
const FlowParts = (() => {
  const T = THREE, PI = Math.PI;
  const HY = 180, REF = -165, TIP = REF - 155.5, AXIS = REF - 106 - 79.5, PR = 79.5, BORE = 75, FRONT = 109, SIDE = 70, FACE = 126;
  // Клеммы: столбик в левой половине отсека, назначение — РЭ, с. 37
  const ORDER = ['1', '2', '26', '27', '24', '25', '22', '23'],
    PX = -20, PZ = 76,
    pinY = (i) => 34 - i * 8 - (i > 1 ? 4 : 0),
    PINS = Object.fromEntries(ORDER.map((k, i) => [k, [PX, pinY(i), PZ]]));

  // ---------- Геометрия
  const cache = {};
  function body(key) {
    if (cache[key]) return cache[key].clone();
    const [n, , blob] = FlowBodies[key],
      raw = Uint8Array.from(atob(blob), (v) => v.charCodeAt(0)).buffer,
      g = new T.BufferGeometry(),
      pos = Float32Array.from(new Int16Array(raw, 0, n * 3), (v) => v / 50),
      uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      uv[2 * i] = (pos[3 * i] + pos[3 * i + 1] * 0.6) / 60;
      uv[2 * i + 1] = (pos[3 * i + 2] + pos[3 * i + 1] * 0.8) / 60;
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(new Uint16Array(raw.slice(n * 6)), 1));
    g.computeVertexNormals();
    cache[key] = g;
    return g.clone();
  }
  function merge(list) {
    const parts = list.map((g) => (g.index ? g.toNonIndexed() : g)),
      n = parts.reduce((a, g) => a + g.attributes.position.count, 0),
      out = new T.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = new Float32Array(n * size);
      let o = 0;
      for (const g of parts) {
        a.set(g.attributes[k].array, o);
        o += g.attributes[k].array.length;
      }
      out.setAttribute(k, new T.BufferAttribute(a, size));
    }
    return out;
  }
  const boxG = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z),
    turned = (pts, seg = 48) => new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(Math.max(r, 1e-4), z)), seg).rotateX(PI / 2),
    rodG = (r, z1, z2, x = 0, y = 0, seg = 24) => new T.CylinderGeometry(r, r, z2 - z1, seg).rotateX(PI / 2).translate(x, y, (z1 + z2) / 2),
    down = (g) => g.rotateX(PI / 2), // z → −y
    along = (g) => g.rotateY(PI / 2), // z → x
    left = (g) => g.rotateY(-PI / 2); // z → −x
  const panHead = (r, h, seg = 24) => turned([[0, 0], [r * 0.96, 0], [r, h * 0.12], [r, h * 0.42], [r * 0.93, h * 0.7], [r * 0.74, h * 0.9], [r * 0.4, h], [0, h]], seg);
  const groove = (r, a, b, p, d) => {
    const o = [];
    for (let z = a; z < b - 1e-6; z += p) o.push([r - d, z], [r, z + p * 0.45], [r, z + p * 0.55]);
    return [...o, [r - d, b]];
  };
  const hexG = (af, z1, z2, ri = 0) => {
    const s = new T.Shape(Array.from({ length: 6 }, (_, i) => new T.Vector2((af / 1.732) * Math.cos((i * PI) / 3), (af / 1.732) * Math.sin((i * PI) / 3))));
    if (ri) {
      const h = new T.Path();
      h.absarc(0, 0, ri, 0, 2 * PI, true);
      s.holes.push(h);
    }
    return new T.ExtrudeGeometry(s, { depth: z2 - z1 - 1.6, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.7, bevelOffset: -0.7, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, z1 + 0.8);
  };
  /** Винт с внутренним шестигранником: головка и тёмное гнездо */
  const hexScrew = (r, h, len) => turned([[0, -len], [r * 0.55, -len], [r * 0.55, 0], [r, 0], [r, h * 0.9], [r * 0.92, h], [0, h]], 24);

  // ---------- Надписи
  function print(w, h, k, draw) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const x = c.getContext('2d');
    x.scale(k, k);
    x.lineJoin = 'round';
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const say = (t, px, py, size, o = {}) => {
      x.font = (o.thin ? '' : 'bold ') + size + 'px Arial, "Liberation Sans", sans-serif';
      x.textAlign = o.align || 'left';
      x.textBaseline = 'alphabetic';
      x.fillStyle = o.color || '#15181b';
      o.max ? x.fillText(t, px, py, o.max) : x.fillText(t, px, py);
    };
    draw(x, say, w, h);
    return map;
  }
  const plate = (x, w, h, r = 2, c = '#d7dadb') => {
    x.fillStyle = c;
    x.beginPath();
    x.roundRect(0, 0, w, h, r);
    x.fill();
  };

  function build(c) {
    const { M, mm, add, whole, ownCut, cam, canvas, group, parts } = c,
      still = matchMedia('(prefers-reduced-motion:reduce)');
    const cut = ownCut([new T.Plane(new T.Vector3(1, 0, 0), 1e5)]),
      own = (m) => cut.wrap(m),
      fixed = whole;
    const metre = (g) => g.scale(0.001, 0.001, 0.001),
      put = (name, g, m, p = [0, HY, 0], off = [0, 0, 0], shell = false) => add(name, metre(g), m, p, 'y', off, shell);
    const blue = own(M.paint({ color: 0x2f76c4, roughness: 0.42 })),
      pale = own(M.paint({ color: 0xb9bfc8, roughness: 0.5 })),
      steel = own(M.stainless({ roughness: 0.38, metalness: 0.7 })),
      steelT = own(M.steel({ color: [0.66, 0.65, 0.62], roughness: 0.34, metalness: 0.8 })),
      nickel = own(M.stainless({ color: [0.72, 0.68, 0.62], roughness: 0.3, metalness: 0.72 })),
      pipeM = own(M.steel({ color: [0.5, 0.53, 0.56], roughness: 0.5, metalness: 0.72 })),
      dark = own(M.plastic({ color: 0x23282d, roughness: 0.6 })),
      grey = own(M.plastic({ color: 0x8b9298, roughness: 0.62 })),
      cream = own(M.plastic({ color: 0xd9dbd6, roughness: 0.6 })),
      seal = own(M.rubber({ color: [0.03, 0.03, 0.035], roughness: 0.6 })),
      peek = own(M.plastic({ color: 0xb99a6a, roughness: 0.55 })),
      black = own(M.rubber()),
      plain = fixed(M.stainless({ roughness: 0.36, metalness: 0.75 })),
      flat = (hex) => fixed(M.plastic({ color: hex, roughness: 0.45 })),
      core = (hex) => own(M.plastic({ color: hex, roughness: 0.45 }));
    const film = (map, o) => new T.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.1, transparent: true, clippingPlanes: cut.planes, clipIntersection: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o });
    const HEAD = [0, HY, 0],
      oCap = [0, 0, 190], oDisp = [0, 0, 118], oFlap = [0, 0, 62], oBoard = [0, 0, 30],
      oSideCap = [150, 0, 0], oIsem = [98, 0, 0], oPower = [62, 0, 0],
      oGland = [-58, 0, 0], oNut = [-92, 0, 0], oSens = [0, -40, 0], oFit = [0, -84, 0], oPipe = [0, -128, 0];

    // ---------- Корпус
    put('Корпус преобразователя', body('housing'), blue, HEAD, undefined, true);
    for (const a of [45, 135, 225, 315]) {
      const g = hexScrew(3.6, 3.4, 7).rotateY(PI / 2).rotateZ(-0.62).translate(42.5, -107, 0).rotateY((-a * PI) / 180);
      put('Болты поворота корпуса', g, plain, HEAD);
    }
    // Зажим крышки, 3 мм под шестигранник
    put('Зажим крышки', merge([boxG(9, 7, 9, 0, -71, 111), hexScrew(3.2, 3, 12).translate(0, -68, 114)]), plain, HEAD);
    put('Зажим крышки', hexG(3, 0, 2).translate(0, -68, 115.6), dark, HEAD);
    // Клемма PE снаружи
    put('Клемма заземления PE', left(merge([turned([[0, -8], [2, -8], [2, 0], [5.4, 0], [5.4, 1.2], [0, 1.2]], 24), boxG(12, 7, 1.6, 0, 0, 2), panHead(3.6, 2.6).translate(0, 0, 2.8)])), plain, [-66, HY - 58, 77]);
    // Табличка на верху корпуса
    {
      const map = print(52, 30, 14, (x, say, w, h) => {
        plate(x, w, h, 1.6);
        say('РАСХОДОМЕР ТЕПЛОВОЙ МАССОВЫЙ', 2, 4.4, 2.6, { max: 48 });
        say('t-mass I 300 · HART 7 · ПО 01.00.zz', 2, 8.4, 2.4, { max: 48, thin: true });
        say('ПОЗ: 10-FT-106', 2, 12.4, 2.8);
        say('Питание 1(+) 2(−): 24 В ⎓ ±20 %', 2, 16.6, 2.4, { thin: true });
        say('Выход 26(+) 27(−): 4–20 мА HART', 2, 20.2, 2.4, { thin: true });
        say('T среды −40…+180 °C · IP66/67', 2, 23.8, 2.4, { thin: true });
        say('Воздух · DN150 · 73–7335 кг/ч', 2, 27.4, 2.4, { thin: true });
      });
      const g = new T.CylinderGeometry(66.7, 66.7, 52, 24, 1, true, -0.23 - 0.5, 0.46).rotateZ(PI / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        uv.setXY(i, 1 - v, 1 - u);
      }
      put('Заводская табличка', g, film(map, { side: T.DoubleSide, metalness: 0.35 }), [2, HY, 0], undefined, true);
    }

    // ---------- Крышка клеммного отсека со стеклом
    const LID = [0, HY, FRONT],
      cap = [
        put('Крышка клеммного отсека', body('capGlass'), pale, LID, oCap, true),
        put('Стекло крышки', rodG(47, 28.4, 33.4, 0, 0, 64), fixed(new T.MeshPhysicalMaterial({ color: 0xdfeaf0, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false, clippingPlanes: cut.planes, clipIntersection: true })), LID, oCap, true),
        put('Уплотнение крышки', new T.TorusGeometry(59.6, 1.3, 12, 96).translate(0, 0, -0.6), seal, LID, oCap),
      ];
    // Крышка отсека электроники: глухая
    const sideCap = [
      put('Крышка отсека электроники', along(body('capBlind')), pale, [SIDE, HY, 0], oSideCap, true),
      put('Уплотнение крышки электроники', along(new T.TorusGeometry(59.2, 1.3, 12, 96).translate(0, 0, -0.6)), seal, [SIDE, HY, 0], oSideCap),
    ];
    void sideCap;

    // ---------- Дисплей в держателе
    const K = 0.93,
      SHOWN = [0, HY, FACE],
      lcdMap = (() => {
        const q = document.createElement('canvas');
        q.width = 960;
        q.height = 512;
        const m = new T.CanvasTexture(q);
        m.colorSpace = T.SRGBColorSpace;
        m.anisotropy = 8;
        return m;
      })();
    const face = print(94, 94, 12, (x, say) => {
      x.translate(47, 47);
      x.fillStyle = '#262b31';
      x.beginPath();
      x.arc(0, 0, 47, 0, 7);
      x.fill();
      x.fillStyle = '#0d1013';
      x.beginPath();
      x.roundRect(-31, -26, 62, 34.5, 1.6);
      x.fill();
      for (const [i, t] of ['−', '+', 'E'].entries()) {
        const k = (i - 1) * 17;
        x.strokeStyle = '#aeb6bd';
        x.lineWidth = 0.7;
        x.fillStyle = '#343b42';
        x.beginPath();
        x.roundRect(k - 6, 14, 12, 12, 1.6);
        x.fill();
        x.stroke();
        say(t, k, t === 'E' ? 23.1 : 22.9, t === 'E' ? 8.5 : 10, { align: 'center', color: '#eef2f4' });
      }
      say('10-FT-106', 0, 36.5, 4, { align: 'center', color: '#8e979f', thin: true });
    });
    const lcdM = new T.MeshBasicMaterial({ map: lcdMap, clippingPlanes: cut.planes, clipIntersection: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
      disp = [
        put('Держатель дисплея', body('holder').scale(K, K, 1), dark, SHOWN, oDisp),
        put('Дисплей', new T.CircleGeometry(46.4, 64).translate(0, 0, 0.12), film(face, { transparent: false, roughness: 0.35 }), SHOWN, oDisp),
        put('Дисплей', new T.PlaneGeometry(58, 31).translate(0, 8.8, 0.3), lcdM, SHOWN, oDisp),
      ];
    disp[2].userData.lcd = disp[1].userData.keys = true;
    const lcd = lcdMap.image.getContext('2d');

    // ---------- Клеммы: отсек ввода-вывода слева
    const holeM = flat(0x0c0f12);
    put('Модуль ввода-вывода', merge([boxG(25, 78, 9, PX - 1, 1, 64.5), boxG(18, 17, 9, PX, pinY(0.5), 71), boxG(18, 49.5, 9, PX, (pinY(2) + pinY(7)) / 2, 71)]), dark, HEAD, oBoard);
    for (const [i, k] of ORDER.entries()) {
      const y = pinY(i),
        tag = (o) => (o.userData.pin = k);
      // Рычажок пружины и отверстие под жилу
      tag(put('Клеммы', boxG(7.6, 6.4, 2.6, PX + 4.2, y, PZ + 0.4), i < 2 ? own(M.plastic({ color: 0xd98a35, roughness: 0.5 })) : cream, HEAD, oBoard));
      tag(put('Клеммы', merge([boxG(4, 0.9, 0.2, PX + 4.2, y, PZ + 1.8), rodG(2.3, PZ - 1, PZ - 0.35, PX - 4.6, y)]), holeM, HEAD, oBoard));
      tag(put('Клеммы', merge([rodG(2.7, PZ - 1.2, PZ - 0.45, PX - 4.6, y)]), nickel, HEAD, oBoard));
    }
    put('Клеммы', new T.PlaneGeometry(7, 70).translate(PX + 13, 1, 69.4), film(print(7, 70, 16, (x, say) => {
      plate(x, 7, 70, 0.6, '#e9ebe6');
      ORDER.forEach((k, i) => say(k + (i % 2 ? '−' : '+'), 3.5, 36 - pinY(i) + 1.4, 3.6, { align: 'center' }));
    })), HEAD, oBoard);
    // Земля внутри отсека
    put('Винт земли внутри', merge([rodG(5, 60, 62, -40, -28), panHead(3.6, 3).translate(-40, -28, 62)]), own(M.brass()), HEAD);

    // Крышка клемм на петле справа, с наклейкой
    const HINGE = [-1, HY, 66.4],
      flap = [
        put('Крышка клемм', body('flap').translate(1, 0, -2.4), cream, HINGE, oFlap),
        put('Крышка клемм', new T.PlaneGeometry(36, 82).translate(-20, 1, 22.75), film(print(36, 82, 14, (x, say) => {
          say('Power', 18, 8, 4.4, { align: 'center' });
          say('1(+)  2(−)   24 В ⎓', 18, 13.4, 3, { align: 'center', thin: true });
          say('Отключите питание', 18, 24, 3, { align: 'center', thin: true, max: 32 });
          say('до открытия', 18, 28, 3, { align: 'center', thin: true });
          x.strokeStyle = '#c33a2e';
          x.lineWidth = 0.7;
          x.strokeRect(3.4, 20, 29.2, 10.4);
          say('I/O', 18, 52, 4.4, { align: 'center' });
          say('26(+) 27(−)  4–20 мА HART', 18, 57.4, 2.6, { align: 'center', thin: true, max: 33 });
          say('24(+) 25(−)  не занято', 18, 61.6, 2.6, { align: 'center', thin: true, max: 33 });
          say('22(+) 23(−)  не занято', 18, 65.8, 2.6, { align: 'center', thin: true, max: 33 });
        })), HINGE, oFlap),
      ];

    // ---------- Главный модуль электроники: правая половина отсека (РЭ, с. 133 и 149)
    const sh = new T.Shape();
    sh.moveTo(1, -44);
    sh.lineTo(22, -44);
    sh.absarc(0, 0, 49.5, -1.1, 0.95);
    sh.lineTo(1, 44);
    sh.closePath();
    const main = MachineKit.board({ w: 100, h: 100, seed: 300, px: 15, traces: 60, name: 'Главный модуль электроники', outline: sh });
    main.box(24, 7, 15, 15, 12, 0xc9ced2, { metal: true }).box(24, 4.4, 11, 7.4, 0.2, 0x0b0d0f, { z: 12.9 })
      .box(6, -13, 9, 13, 3.6, 0x2b3036)
      .box(7, -31, 10, 21, 9, 0x3a4148)
      .box(35, -15, 6, 12, 7, 0xeceae0).box(24, -33, 17, 9, 5, 0x1f2428, { label: 'T-DAT', ink: '#cfd6da' })
      .qfp(22, 30, { size: 9, n: 10, label: ['MCU'] }).soic(38, 22, { n: 8, label: ['ПАМЯТЬ'], rot: 90 }).soic(19, -14, { n: 8, label: ['HART'], rot: 90 })
      .text(24, 17.6, 'SERVICE INTERFACE', 2.1).text(12, 17, '1 2 3 4 5', 1.7).text(13.6, -7.6, '1', 2.2).text(6, -4.6, 'OFF ON', 2);
    for (let i = 0; i < 4; i++) main.box(4.4, -23.4 - i * 5, 3.6, 3.6, 0.8, 0xd8dbd6, { z: 9.8 }).cyl(9.6, -23.4 - i * 5, 1.7, 0.3, 0x0c0f12, { z: 9.8 });
    c.mount(main.build(), [0, HY, 66], oBoard);
    // Переключатель WP: четыре движка, работает только первый
    const knobM = flat(0xf0efe8),
      knobs = [0, 1, 2, 3].map((i) => {
        const o = put('Переключатель WP', boxG(3.2, 2.2, 1.6, 0, -8.2 - i * 3.2, 71.2), knobM, [4, HY, 0], oBoard);
        if (!i) o.userData.wp = true;
        return o;
      }),
      wpRow = parts().find((p) => p.obj === knobs[0]);
    // Светодиоды: питание, состояние, не используется, связь, CDI
    const leds = [0, 1, 2, 3, 4].map((i) => {
      const m = fixed(M.plastic({ color: 0x3a4148, roughness: 0.4 }));
      const o = put('Светодиоды', boxG(1.9, 2.8, 1, 4.6 + i * 2.8, 12.4, 67.6), m, HEAD, oBoard);
      o.userData.led = i;
      return o;
    });

    // ---------- Отсек электроники справа
    const turnX = [0, PI / 2, 0];
    const isem = MachineKit.board({ r: 47, seed: 41, px: 14, traces: 110, name: 'Модуль электроники сенсора ISEM' });
    isem.qfp(0, 8, { size: 13, n: 14, label: ['MCU', 'РАСХОД'] }).soic(-24, 14, { n: 14, label: ['АЦП', '24 бит'] }).soic(24, 14, { n: 14, label: ['АЦП', '24 бит'] }).soic(-22, -10, { n: 8, label: ['МОСТ', 'НАГРЕВ'] }).soic(20, -9, { n: 8, label: ['ИСТ', 'ТОКА'] })
      .plug(0, -30, 5, { wires: [0xc62f2a, 0xf0efe9, 0x2a3f86, 0xe8c22e, 0x2b2d31] }).box(-36, 0, 7, 17, 3.4, 0xe9e4d2, { z: -4.4 }).crystal(0, 27, { label: '16.000' }).tant(-30, -22).fill(26).text(0, 38, 'S-DAT', 3);
    c.mount(isem.build(), [38, HY, 0], oIsem, turnX);
    const power = MachineKit.board({ r: 47, seed: 77, px: 14, traces: 80, name: 'Модуль питания' });
    power.relay(-18, 14, { w: 20, h: 15, z: 14, label: 'ТРАНСФ.', color: 0x2c3136 }).elcap(18, 20, { r: 7, h: 15, label: '470 µF' }).elcap(24, -2, { r: 5, h: 12, label: '100 µF' }).coil(4, -8, { size: 11 }).soic(-22, -12, { n: 8, label: ['DC/DC', '24 В'] }).terminal(0, -32, 4, { pitch: 5 }).box(-36, 0, 7, 17, 3.4, 0xe9e4d2).fill(18);
    c.mount(power.build(), [8, HY, 0], oPower, turnX);
    put('Стойки плат', along(merge([[30, 26], [-30, 26], [30, -26], [-30, -26]].map(([a, b]) => hexG(6, -38, 37).translate(a, b, 0)))), plain, HEAD, oPower);

    // Шлейфы через окно в перегородке: главный модуль — модуль питания и ISEM. Перемычка к модулю ввода-вывода идёт под краем платы.
    // Вид и число шлейфов условные: РЭ показывает модули, но не разъёмы между ними.
    const LINK = 'Шлейф между отсеками', JUMP = 'Перемычка ввода-вывода',
      tape = (name, pts, y, n) => {
        // Плоский шлейф: n жил рядом, первая красная.
        const lane = (i) => {
          const d = (i - (n - 1) / 2) * 1.27;
          return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, y + d, z)), false, 'centripetal'), 26, 0.62, 6, false);
        };
        put(name, lane(n - 1), core(0xc9382e), HEAD, oBoard);
        put(name, merge(Array.from({ length: n - 1 }, (_, i) => lane(i))), core(0xaeb7bf), HEAD, oBoard);
      },
      shoe = (name, w, h, d, x, y, z) => put(name, boxG(w, h, d, x, y, z), core(0x2c3238), HEAD, oBoard);
    // Окно: x 16…38, y −12…14, z 50…62. Гнездо стоит на обороте главного модуля
    shoe('Главный модуль электроники', 17, 19, 3, 27, 1, 63.4);
    shoe(LINK, 15, 17.4, 2.6, 27, 1, 60.5);
    tape(LINK, [[22.5, 60], [22.5, 53], [20, 46], [17.5, 40], [15.5, 36]], 1, 12);
    tape(LINK, [[31, 60], [31, 53], [30.5, 46], [30, 40], [31.4, 36]], 1, 12);
    shoe(LINK, 3.4, 15.8, 6, 14, 1, 36);
    shoe(LINK, 3, 15.8, 6, 32.2, 1, 36);
    // Перемычка между двумя модулями клеммного отсека
    shoe(JUMP, 2.6, 13, 3, -7.4, 27, 62);
    shoe(JUMP, 5, 13, 2.8, 5, 27, 63.4);
    tape(JUMP, [[-6.2, 61.8], [-2, 61.4], [3, 61.8]], 27, 9);

    // ---------- Кабельные вводы M20: питание, сигнал, заглушка
    const EX = -66, ENTRY = [38, 2, -34];
    for (const [i, y] of ENTRY.entries()) {
      const at = [EX, HY + y, 77];
      if (i === 2) {
        put('Заглушка ввода', left(merge([turned([[0, -13], ...groove(9.9, -13, 0, 1.5, 0.9), [13, 0], [13, 1.4], [0, 1.4]], 40), hexG(22, 1.4, 8)])), nickel, at, oGland, true);
        continue;
      }
      put('Кабельный ввод', left(turned([[6.4, -13], ...groove(9.9, -13, 0, 1.5, 0.9), [13.4, 0], [13.4, 1.4], [6.4, 1.4], [6.4, -13]])), nickel, at, oGland, true);
      put('Кабельный ввод', left(hexG(24, 1.4, 13, 6.4)), nickel, at, oGland, true);
      put('Гайка ввода', left(hexG(22, 14, 24, 5.6)), nickel, at, oNut, true);
      put('Гайка ввода', left(turned([[5.4, 24], [10.6, 24], [8.6, 28], [5.4, 28], [5.4, 24]])), nickel, at, oNut, true);
      put('Уплотнение ввода', left(turned([[4.4, 4], [6.3, 4], [6.3, 23], [4.4, 23], [4.4, 4]], 32)), seal, at, oNut);
    }
    const curve = (name, mat, pts, r, off, seg = 50, side = 10) => put(name, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, 'centripetal'), seg, r, side, false), mat, HEAD, off);
    // Кабели: петля для стока воды ниже ввода (РЭ, с. 45)
    const oCable = [-120, 0, 0];
    curve('Кабель питания', black, [[EX + 12, 38, 77], [EX - 34, 38, 77], [EX - 56, 26, 74], [EX - 66, -20, 62], [EX - 70, -110, 40]], 4.3, oCable, 60, 14);
    curve('Кабель сигнала', black, [[EX + 12, 2, 77], [EX - 30, 2, 77], [EX - 44, -8, 76], [EX - 50, -44, 70], [EX - 54, -110, 58]], 4.3, oCable, 60, 14);
    // Жилы: на месте, вынуты
    const WIRES = { 1: [0xb5532a, 38, 1.7], 2: [0x2a4f9e, 38, -1.7], 26: [0xc62f2a, 2, 1.7], 27: [0x24282c, 2, -1.7] },
      wires = {};
    for (const k in WIRES) {
      const [col, y, d] = WIRES[k], m = core(col), e = PINS[k],
        inn = [[EX + 9, y + d, 77], [-49, y + d * 1.4, 77], [-39, (y + e[1]) / 2 + d, 79], [PX - 8.5, e[1], 83]],
        kind = +k > 2 ? 'loop' : 'power',
        a = curve('Жилы кабелей', m, [...inn, [PX - 5.2, e[1], 82], [PX - 4.6, e[1], PZ - 1]], 1.25, oBoard, 60, 8),
        b = curve('Жилы кабелей', m, [...inn.slice(0, 2), [-40, y + d * 2, 96], [-34, y + d * 4, 108]], 1.25, oBoard, 50, 8),
        f = put('Жилы кабелей', rodG(1.7, PZ - 1, PZ + 5, PX - 4.6, e[1]), kind === 'loop' ? core(0xe8e2d2) : core(0xd9d4c6), HEAD, oBoard);
      for (const o of [a, b, f]) o.userData.wire = kind, (o.userData.pin2 = k);
      b.visible = !(b.userData.hidden = true);
      wires[k] = [a, b, f];
    }
    // Защитная жила на внутренний винт земли
    curve('Жилы кабелей', core(0x6a9a35), [[EX + 9, 38, 75.4], [-50, 34, 74], [-46, 6, 68], [-41, -20, 66], [-40, -27, 64]], 1.25, oBoard, 50, 8).userData.wire = 'pe';
    // Шлейф дисплея: свёрнут за держателем или тянется к снятому
    const flex = [
      curve('Кабель дисплея', black, [[35, -15, 73], [38, -14, 84], [26, -8, 92], [16, -2, 101]], 1.5, oBoard, 40, 8),
      curve('Кабель дисплея', black, [[35, -15, 73], [40, -14, 92], [50, -16, 116], [60, -38, 124], [68, -76, 116]], 1.5, oBoard, 50, 8),
    ];
    flex[1].visible = !(flex[1].userData.hidden = true);

    // ---------- Датчик: трубка со шкалой, фитинг, наконечник
    const tubeP = [[6, 118], [9, 118], [9, -TIP - 44], [6, -TIP - 44], [6, 118]];
    put('Датчик', down(turned(tubeP, 56)), steel, HEAD, oSens, true);
    put('Датчик', down(turned([[6, 100], [13, 100], [13, 104], [9.2, 121], [6, 121], [6, 100]], 40)), steelT, HEAD, oSens);
    // Шкала врезки: число на верхней кромке фитинга — глубина от неё до конца датчика
    {
      const H1 = 128, H2 = 320.5 - 60, H = H2 - H1;
      const map = print(26, H, 10, (x, say) => {
        const Y = (m) => -(TIP + m) - H1;
        for (let m = 60; m <= 200; m += 1) {
          const y = Y(m);
          if (y < 0 || y > H) continue;
          x.fillStyle = '#20252a';
          x.fillRect(13 - (m % 10 ? (m % 5 ? 2 : 3) : 4.4), y - 0.13, m % 10 ? (m % 5 ? 2 : 3) : 4.4, 0.26);
          if (m % 10 === 0) say(String(m), 13.8, y + 1.2, 3.4, { thin: true });
        }
        x.fillRect(1.6, 6, 5, 0.7);
        x.beginPath();
        x.moveTo(9, 6.35), x.lineTo(5.6, 4.6), x.lineTo(5.6, 8.1), x.fill();
      });
      const g = new T.CylinderGeometry(9.08, 9.08, H, 40, 1, true, -1.45, 2.9).translate(0, -(H1 + H / 2), 0);
      put('Шкала глубины врезки', g, film(map, { metalness: 0.4 }), HEAD, oSens, true);
    }
    const tip = put('Наконечник датчика', body('tip'), steelT, [0, HY + TIP, 0], oSens, true);
    tip.userData.tip = true;
    // Два элемента: подогреваемый и измеритель температуры газа
    const hotM = fixed(M.stainless({ roughness: 0.4, metalness: 0.5 })),
      element = (x, m, name) => put(name, merge([turned([[0, 9], [1.1, 9.2], [1.5, 10], [1.5, 34], [0, 34]], 20)]).rotateX(-PI / 2).translate(x, 0, 0), m, [0, HY + TIP, 0], oSens);
    element(3.2, hotM, 'Подогреваемый элемент');
    element(-3.2, plain, 'Датчик температуры газа');
    [0xc62f2a, 0xf0efe9, 0x2a3f86, 0xe8c22e].forEach((h, i) => {
      const q = (i - 1.5) * 1.5;
      curve('Провода датчика', flat(h), [[q, TIP + 36, 0], [q, -200, 0], [q, -110, 0], [q * 1.5, -60, q], [16, -46, q * 3], [40, -34, q * 2]], 0.6, oSens, 60, 6);
    });
    // Отложения на элементах и капли
    const dirt = put('Отложения', body('tip').scale(1.05, 1, 1.05), fixed(M.ceramic({ color: [0.36, 0.27, 0.17], roughness: 0.95, transparent: true, opacity: 0.86 })), [0, HY + TIP, 0], oSens);
    const lump = put('Отложения', merge([[3.2, 2.3], [-3.2, 2.1]].map(([x, r]) => new T.CapsuleGeometry(r, 17, 6, 14).translate(x, 20, 0))), dirt.material, [0, HY + TIP, 0], oSens);
    const drops = put('Капли конденсата', merge(Array.from({ length: 34 }, (_, i) => new T.SphereGeometry(0.8 + ((i * 1.31) % 1.3), 10, 8).scale(1, 1.25, 1).translate(((i * 7.7) % 26) - 13, 4 + ((i * 5.3) % 38), 9.2 * (i % 2 ? 1 : -1) + ((i * 3.1) % 3) - 1.5))), fixed(M.plastic({ color: 0x9fd2ee, roughness: 0.06, transparent: true, opacity: 0.75 })), [0, HY + TIP, 0], oSens);
    const bad = [dirt, lump, drops];
    for (const o of bad) o.visible = !(o.userData.hidden = true);

    // Обжимной фитинг G1": корпус 41 мм, накидная гайка 36 мм, два стопорных винта 3 мм
    const R0 = -REF;
    put('Корпус фитинга', down(turned([[9.3, R0 + 10], [18, R0 + 10], [18, R0 + 46], [16.6, R0 + 46], ...groove(16.6, R0 + 46, R0 + 66, 2.3, 1.3).slice(1), [15.3, R0 + 66], [9.3, R0 + 66], [9.3, R0 + 10]])), steelT, HEAD, oFit);
    put('Корпус фитинга', down(hexG(41, R0 + 33, R0 + 46, 17.8)), steelT, HEAD, oFit, true);
    put('Уплотнение PEEK', down(turned([[9.2, R0 + 8], [14, R0 + 8], [12, R0 + 17], [9.2, R0 + 17], [9.2, R0 + 8]])), peek, HEAD, [0, -62, 0]);
    put('Накидная гайка', down(hexG(36, R0 + 16, R0 + 30, 18.1)), steel, HEAD, [0, -52, 0], true);
    put('Накидная гайка', down(turned([[9.3, R0], [16.4, R0], [17.6, R0 + 1.2], [17.6, R0 + 16], [14.2, R0 + 16], [14.2, R0 + 7.6], [9.3, R0 + 7.6], [9.3, R0]])), steel, HEAD, [0, -52, 0], true);
    for (const a of [-0.45, 0.45 + PI]) put('Стопорный винт', merge([rodG(2.6, 10, 18.2)]).rotateY(a).translate(0, -R0 - 7.6, 0), dark, HEAD, [0, -52, 0]);
    // Бобышка и труба
    put('Приварная бобышка', down(turned([[15.6, R0 + 46.6], [21, R0 + 46.6], [21.6, R0 + 47.4], [21.6, R0 + 104], [25, R0 + 108.5], [15.6, R0 + 108.5], [15.6, R0 + 46.6]])), pipeM, HEAD, oPipe, true);
    const PY = HY + AXIS,
      END = 165, WIN = [-74, 74], GAPE = 0.86, SIDEWAYS = 1.5 * PI,
      pipe = (name, g, m, shell = true) => put(name, g.rotateY(PI / 2), m, [0, PY, 0], oPipe, shell),
      sharp = (pts, seg = 96, a = 0, w = 2 * PI) => new T.LatheGeometry(pts.flatMap(([r, z]) => [0, 1].map(() => new T.Vector2(Math.max(r, 1e-4), z))), seg, a, w).rotateX(PI / 2),
      ring = (r, R1, z0, z1) => [[r, z0], [R1, z0], [R1, z1], [r, z1], [r, z0]];
    pipe('Трубопровод DN150', sharp(ring(BORE, PR, -END, WIN[0])), pipeM);
    pipe('Трубопровод DN150', sharp(ring(BORE, PR, WIN[1], END)), pipeM);
    const edge = (a, out) => {
      const r = new T.Vector3(Math.sin(a), -Math.cos(a), 0),
        n = new T.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(out),
        up = new T.Vector3().crossVectors(n, r);
      return new T.PlaneGeometry(PR - BORE, WIN[1] - WIN[0]).applyMatrix4(new T.Matrix4().makeBasis(r, up, n).setPosition(r.multiplyScalar((PR + BORE) / 2).setZ((WIN[0] + WIN[1]) / 2)));
    };
    pipe('Трубопровод DN150', merge([sharp(ring(BORE, PR, WIN[0], WIN[1]), 90, SIDEWAYS + GAPE, 2 * PI - 2 * GAPE), edge(SIDEWAYS + GAPE, -1), edge(SIDEWAYS - GAPE, 1)]), pipeM);
    // Стрелка потока на трубе
    put('Стрелка потока', new T.CylinderGeometry(PR + 0.3, PR + 0.3, 70, 20, 1, true, 0.42, 0.34).rotateZ(PI / 2).rotateX(0), film(print(70, 27, 8, (x) => {
      x.fillStyle = '#e9f1f6';
      x.beginPath();
      for (const [a, b] of [[4, 9], [46, 9], [46, 3], [66, 13.5], [46, 24], [46, 18], [4, 18]]) x.lineTo(a, b);
      x.fill();
    }), { side: T.DoubleSide }), [-112, PY, 0], oPipe).visible = false;

    // ---------- Газ: частицы летят вдоль трубы, скорость — по расходу
    const N = 150,
      dots = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6).scale(3.4, 0.75, 0.75), new T.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.62, clippingPlanes: cut.planes, clipIntersection: true }), N),
      seeds = Array.from({ length: N }, (_, i) => {
        const a = i * 2.399963, r = BORE * 0.95 * Math.sqrt((i + 0.5) / N);
        return [((i * 61.8) % 100) / 100, r * Math.cos(a), r * Math.sin(a), 1 - (r / BORE) ** 4 * 0.45];
      });
    dots.name = 'Поток газа';
    dots.userData.flow = dots.userData.hidden = true;
    dots.frustumCulled = false;
    dots.scale.setScalar(0.001);
    group.add(dots);
    const one = new T.Matrix4();
    let run = 0;
    function drift(v) {
      run += v;
      for (let i = 0; i < N; i++) {
        const [p, y, z, k] = seeds[i];
        let x = (((p + run * k) % 1) + 1) % 1;
        x = -END + x * 2 * END;
        // Струя обходит датчик
        const near = Math.exp(-((x / 26) ** 2)),
          tall = y > TIP - AXIS - 4 ? 1 : 0,
          zz = z + tall * near * Math.exp(-((z / 14) ** 2)) * (z >= 0 ? 15 : -15);
        one.makeTranslation(x, PY + y, zz);
        dots.setMatrixAt(i, one);
      }
      dots.instanceMatrix.needsUpdate = true;
    }
    drift(0);

    // ---------- Снятие крышки и дисплея: v от 0 (собрано) до 1, крышка клемм: w
    const rowOf = (o) => parts().find((p) => p.obj === o),
      capRows = cap.map(rowOf), dispRows = disp.map(rowOf), flapRows = flap.map(rowOf),
      A = new T.Vector3(...LID), B = new T.Vector3(...SHOWN),
      REST = new T.Vector3(-104, HY - 176, 112), HANG = new T.Vector3(84, HY - 92, 128),
      zAxis = new T.Vector3(0, 0, 1),
      qRest = new T.Quaternion().setFromEuler(new T.Euler(-0.35, 0.35, 0)),
      qHang = new T.Quaternion().setFromEuler(new T.Euler(0, 0.16, 0)),
      q0 = new T.Quaternion(), p0 = new T.Vector3();
    let u = 0, w = 0, stamp = 0;
    const ease = (t) => t * t * (3 - 2 * t), part = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    function pose(v) {
      u = v;
      const a = part(v, 0, 0.34), b = ease(part(v, 0.34, 0.66)), d = part(v, 0.6, 1), e = ease(d);
      p0.copy(A);
      p0.z += 16 * a + 70 * Math.sin(b * PI);
      p0.lerp(REST, b);
      q0.setFromAxisAngle(zAxis, 2 * PI * 4 * a).slerp(qRest, b);
      for (const r of capRows) r.base.copy(p0).multiplyScalar(0.001), r.obj.quaternion.copy(q0);
      p0.copy(B).lerp(HANG, e);
      p0.z += 46 * Math.sin(e * PI);
      q0.identity().slerp(qHang, e);
      for (const r of dispRows) r.base.copy(p0).multiplyScalar(0.001), r.obj.quaternion.copy(q0);
      const out = v > 0.8;
      flex[0].visible = !(flex[0].userData.hidden = out);
      flex[1].visible = !(flex[1].userData.hidden = !out);
    }
    const swing = (v) => {
      w = v;
      q0.setFromAxisAngle(new T.Vector3(0, 1, 0), 2.0 * ease(v));
      for (const r of flapRows) r.obj.quaternion.copy(q0);
    };
    const free = { power: false, loop: false };
    function strands() {
      for (const k in wires) {
        const kind = +k > 2 ? 'loop' : 'power',
          off = free[kind] || (k === '26' && state?.loopOpen),
          flip = kind === 'power' && state?.polarity < 0;
        wires[k].forEach((o, i) => (o.visible = !(o.userData.hidden = i === 1 ? !off : off)));
        if (kind === 'power') for (const o of wires[k].slice(0, 2)) o.material = wires[flip ? (k === '1' ? '2' : '1') : k][3];
      }
    }
    for (const k in wires) wires[k].push(wires[k][0].material);

    let state = null, near0 = null, screen = '', drawn = '', seen = null, sign = '', lit = '', warm = 0, phase = 0, moved = 0, beat = 0;
    const pipeRow = parts().find((p) => p.obj.name === 'Трубопровод DN150'),
      turned3 = parts().map((p) => p.obj).filter((o) => /^(Наконечник датчика|Подогреваемый элемент|Датчик температуры газа|Шкала глубины врезки|Отложения)$/.test(o.name));
    /** Что меняется само: экран, светодиоды, нагрев, частицы */
    function sense(s) {
      const r = FlowModel.read(s), wink = Math.floor(s.t * 2) % 2, q = r.led.state;
      seen = FlowMenu.view(s, r);
      screen = JSON.stringify(seen);
      sign = [r.led.power, q === 'redblink' ? (wink ? 'red' : '') : q === 'redgreen' ? (wink ? 'red' : 'green') : q, '', s.com ? 'white' : '', ''].join();
      warm = r.W > 0 ? 1 : 0;
      const now = performance.now(), dt = Math.min(0.1, (now - beat) / 1000 || 0);
      if (!s.near && s.q > 1 && !still.matches && now - beat > 30) {
        beat = now;
        moved += (dt * s.q) / 9000;
        phase = (phase + 1) % 1000;
      } else if (s.near || s.q <= 1) beat = now;
    }
    const LED = { green: 0x35e06b, red: 0xff3b2e, white: 0xf2f6ff, '': 0x3a4148 };
    const info = {
      height: 0.6, center: -0.012, spread: 1.5, rise: -0.02, side: -1,
      azimuth: (st) => (st.cut ? -1.3 : st.explode ? 0.62 : state?.near ? (state.lid ? (near0 === 3 ? 0 : 0.05) : 0.42) : 0.5),
      calls: [
        ['Крышка клеммного отсека', -20, HY + 52, FRONT + 30, oCap, false, -1],
        ['Дисплей и кнопки', -30, HY - 24, FACE, oDisp, true, -1],
        ['Клеммы', PX, HY - 20, 84, oBoard, 'cut', -1],
        ['Корпус преобразователя', -30, HY + 56, 10, [0, 0, 0], 'cut', -1],
        ['Отсек электроники', 90, HY + 40, 40, oSideCap, false, 1],
        ['Кабельные вводы', EX - 20, HY + 2, 77, oGland, 'whole', -1],
        ['Фитинг', 18, HY + REF - 24, 18, oFit, false, 1],
        ['Подогреваемый элемент', 3, HY + TIP + 20, 4, oSens, false, 1],
        ['Труба и газ', 120, PY + 40, 66, oPipe, false, 1],
      ],
      modes: (st) => cut.set(st.cut ? [[1, 0, 0, 1e-5]] : null),
      off: () => cut.set(null),
      miss: () => false,
      poses: [
        { x: 0, y: mm(HY), z: mm(60), az: 0.05, ph: 1.45, rad: 0.42 },
        { x: 0, y: mm(HY + TIP + 26), z: 0, az: 0.1, ph: 1.45, rad: 0.2 },
      ],
      fit(s) {
        const k = s.near ? (s.lid ? (s.probing && (u > 0.9 || s.snap) ? 3 : 2) : 1) : 0;
        state = s;
        if (near0 === k) return false;
        near0 = k;
        info.height = [s.probing ? 0.56 : 0.64, 0.25, 0.36, 0.092][k];
        info.center = [s.probing ? -0.012 : 0.006, mm(HY - 14), mm(HY - 52), mm(HY + 8)][k];
        info.across = k === 3 ? mm(-14) : 0;
        return true;
      },
      dismantle: () =>
        window.FlowRazbor && state ? FlowRazbor.plan({
          id: 'tmass', parts: parts(), HY, REF, FRONT, SIDE, EX,
          loose(k, on) {
            if (free[k] === on) return;
            free[k] = on;
            strands();
          },
          flex(on) {
            flex[0].visible = !(flex[0].userData.hidden = on);
          },
        }) : null,
      key(s) {
        sense(s);
        return [s.lid, s.flap, u.toFixed(3), w.toFixed(3), s.wp, s.loopOpen, s.polarity, s.dirt > 0, s.wet, s.near, screen, phase, sign, warm, s.skew, s.snap].join();
      },
      update(s) {
        state = s;
        if (window.__dismantle?.taken?.length && (s.lid || s.flap)) {
          s.lid = s.flap = false;
          pose(0);
          swing(0);
        }
        const now = performance.now(), dt = Math.min(0.05, (now - stamp) / 1000 || 0.016),
          go = (v, to, sec) => (still.matches || s.snap || Math.abs(to - v) < dt / sec ? to : v + (Math.sign(to - v) * dt) / sec);
        stamp = now;
        const a = s.lid ? 1 : 0, b = s.lid && s.flap && u > 0.95 ? 1 : 0;
        if (u !== a) pose(go(u, a, 2.1));
        if (w !== b) swing(go(w, b, 0.7));
        s.snap = false;
        wpRow.base.x = mm(s.wp ? 7.6 : 4);
        strands();
        const show = (o, on) => (o.visible = !(o.userData.hidden = !on));
        show(dirt, false);
        show(lump, s.dirt > 0);
        show(drops, !!s.wet);
        // Датчик повёрнут от оси трубы
        for (const o of turned3) o.rotation.y = ((s.skew || 0) * PI) / 180;
        if (screen !== drawn) {
          drawn = screen;
          FlowMenu.draw(lcd, 960, 512, seen);
          lcdMap.needsUpdate = true;
        }
        if (sign !== lit) {
          lit = sign;
          sign.split(',').forEach((q, i) => {
            const m = leds[i].material;
            m.color.setHex(LED[q]);
            m.emissive?.setHex(q ? LED[q] : 0);
            m.emissiveIntensity = q ? 0.9 : 0;
          });
        }
        hotM.emissive?.setHex(warm ? 0xff5a1f : 0);
        hotM.emissiveIntensity = warm ? 0.55 : 0;
        // Поток виден на общем виде
        dots.visible = !s.near && !window.__dismantle?.taken?.length;
        dots.position.y = pipeRow.obj.position.y - mm(PY);
        if (moved) drift(moved), (moved = 0);
        return true;
      },
    };
    live = parts;
    // Двойное касание по детали — действие руками, касание кнопки дисплея — нажатие
    const ray = new T.Raycaster();
    function hit(e) {
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height), cam);
      const planes = cut.planes || [],
        list = parts().map((p) => p.obj).filter((o) => o.visible && o.name !== 'Стекло крышки' && !(o.material?.transparent && !o.material.map));
      return ray.intersectObjects(list, true).find((h) => !(planes.length && planes.every((q) => q.distanceToPoint(h.point) < 0)));
    }
    const tell = (n, detail) => canvas.dispatchEvent(new CustomEvent('flow:' + n, { bubbles: true, detail }));
    MachineKit.twice(canvas, (e) => {
      if (!group.visible || !state || window.__dismantle?.taken?.length) return;
      const o = hit(e)?.object;
      if (!o) return;
      if (/^(Крышка клеммного отсека|Уплотнение крышки|Зажим крышки|Держатель дисплея)$/.test(o.name)) tell('lid');
      else if (o.name === 'Крышка клемм') tell('flap');
      else if (o.name === 'Переключатель WP') tell('wp');
    });
    // Клавиши дисплея срабатывают через стекло, крышку снимать не нужно
    let from = null;
    canvas.addEventListener('pointerdown', (e) => (from = e.isPrimary ? [e.clientX, e.clientY] : null));
    canvas.addEventListener('pointerup', (e) => {
      if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8 || !group.visible || window.__dismantle?.taken?.length) return;
      const h = hit(e);
      if (!h?.object.userData.keys) return;
      const p = h.object.worldToLocal(h.point.clone()).multiplyScalar(1000);
      if (p.y > -13 || p.y < -28) return;
      const i = Math.round(p.x / 17);
      if (Math.abs(i) < 2 && Math.abs(p.x - i * 17) < 8) tell('key', ['-', '+', 'E'][i + 1]);
    });
    return info;
  }
  let live = () => [];
  const find = (test) => live().map((p) => p.obj).filter((o) => !o.userData.hidden && test(o));
  /** Точка для щупа в осях сцены: чуть перед отверстием клеммы */
  const clip = (no) => [PINS[no][0] - 4.6, HY + PINS[no][1], PINS[no][2] + 2];
  return { build, find, clip, PINS, ORDER, HY };
})();
