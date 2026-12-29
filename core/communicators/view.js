// Общая геометрия, освещение и материалы из MachineKit. Единицы чертежей — мм.
// 3051T. По РЭ 00809-0100-4001: двухкамерный корпус, плата электроники на двух невыпадающих
// винтах, ЖКИ на межплатных штырях, перемычки ALARM/SECURITY, клеммный блок PWR/COMM и TEST,
// шлейф сенсора с внутренней заглушкой. Места и типы микросхем условные.
// DVC6200. Общеизвестный состав: корпус, основной модуль с платой, преобразователем I/P,
// пневмореле и манометрами, отдельная клеммная коробка (LOOP, TALK), бесконтактный датчик
// положения с магнитной сборкой на штоке. Форма, размеры, разводка и цвета жил условные.
// builders — дополнительные сцены (core/level/parts.js); base = false оставляет только их.
function HartView(canvas, context, host, tools, refresh, { base = true, builders = [], onValve } = {}) {
  const T = THREE,
    { MAT: M, GEO: G, studioEnvironment, clamp, section } = MachineKit;
  const r = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  r.localClippingEnabled = true;
  r.toneMapping = T.NeutralToneMapping;
  r.toneMappingExposure = 1.15;
  host.append(r.domElement);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(26, 1, 0.005, 15);
  scene.environment = studioEnvironment(r, 'hart');
  scene.environmentIntensity = 0.97;
  for (let [x, y, z, p, color] of [
    [-2, 4, 3, 2, 0xfffcf6],
    [4, 2, -3, 3.8, 0xaccfff],
    [1, 1, 3, 0.6, 0xc0e0ff],
  ]) {
    let l = new T.DirectionalLight(color, p);
    l.position.set(x, y, z);
    scene.add(l);
  }
  scene.add(new T.HemisphereLight(0xd2e7ff, 0xa8bdd8, 0.6));
  const mm = (x) => x * 0.001,
    V = (p) => p.map(mm),
    rot = { r: [0, Math.PI / 2, 0], l: [0, -Math.PI / 2, 0], nz: [-Math.PI / 2, 0, 0], y: [0, 0, 0], x: [0, 0, -Math.PI / 2], z: [Math.PI / 2, 0, 0] };
  const green = M.paint({ color: 0x168958 }),
    dark = M.steelDark(),
    metal = M.steel(),
    silver = M.stainless(),
    black = M.rubber(),
    gold = M.brass(),
    white = M.enamel(),
    red = M.paint({ color: 0xf58421 }),
    grey = M.paint({ color: 0x74828b }),
    pipeMat = M.steel({ roughness: 0.36 });

  const labs = [...(base ? [0, 1] : []), ...builders].map(() => {
    const machine = new T.Group();
    scene.add(machine);
    return { machine, parts: [] };
  });
  let lab = labs[0];
  function add(name, g, m, p, a = 'y', off = [0, 0, 0], shell = false) {
    const obj = new T.Mesh(g, m);
    obj.position.set(...V(p));
    obj.rotation.set(...rot[a]);
    obj.name = name;
    obj.userData.outer = shell;
    lab.parts.push({ obj, base: obj.position.clone(), off: new T.Vector3(...V(off)) });
    lab.machine.add(obj);
    return obj;
  }
  const disc = (n, m, p, r, h, a = 'y', o, b = false, ri = 0, seg = 48) =>
    add(
      n,
      G.disc(mm(r), mm(h), mm(Math.min(1.6, h * 0.1, r * 0.07, (r - ri) * 0.3)), seg, mm(ri)),
      m,
      p,
      a,
      o,
      b,
    );
  const box = (n, m, p, w, h, d, f, o, b) => add(n, G.rbox(...V([w, h, d, f]), 2), m, p, 'y', o, b);
  const lathe = (n, m, p, pts, o, b) => add(n, G.lathe(pts.map(V), 64), m, p, 'y', o, b);
  function bolts(p, n, R, size, h, a, o) {
    const g = new T.CylinderGeometry(mm(size), mm(size), mm(h), 6);
    for (let j = 0; j < n; j++) {
      const t = ((2 * j + 1) * Math.PI) / n;
      const x = R * Math.cos(t),
        z = R * Math.sin(t);
      const offset = a === 'x' ? [h / 2, -x, z] : [x, h / 2, z];
      add(
        'Крепёж',
        g,
        silver,
        p.map((v, k) => v + offset[k]),
        a,
        o,
      );
    }
  }
  const tube = (p, r, m, o) =>
    add(
      'Пневмолиния',
      new T.TubeGeometry(new T.CatmullRomCurve3(p.map((v) => new T.Vector3(...V(v)))), 38, mm(r), 10, false),
      m,
      [0, 0, 0],
      'y',
      o,
    );
  function textPlate(p, w, h, off, kind) {
    let c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round((512 * h) / w);
    let ctx = c.getContext('2d'),
      map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    box(
      'Шильдик',
      new T.MeshBasicMaterial({ map, toneMapped: false }),
      p,
      w,
      h,
      0.4,
      0.12,
      off,
      true,
    );
    let previous = '';
    return function (txt, u) {
      let key = txt + u;
      if (previous === key) return false;
      previous = key;
      ctx.fillStyle = kind ? '#b6c4ac' : '#f1f3ea';
      ctx.fillRect(0, 0, 512, c.height);
      ctx.fillStyle = kind ? '#132528' : '#152532';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + Math.round(c.height * 0.51) + 'px ' + (kind ? 'monospace' : 'Arial');
      ctx.fillText(txt, 256, c.height * 0.38, 480);
      ctx.font = 'bold ' + Math.round(c.height * 0.23) + 'px Arial';
      ctx.fillText(u, 256, c.height * 0.82, 455);
      map.needsUpdate = true;
      return true;
    };
  }
  // Узлы с собственным вскрытием: общая плоскость их либо не задевает, либо закрывает платы.
  function ownCut(planes) {
    const uniforms = planes.map(() => ({ value: new T.Vector4(0, 0, -1, 1e5) }));
    MachineKit.CUTS.push({ planes, uniforms });
    return {
      wrap(m) {
        const patch = m.onBeforeCompile;
        m.onBeforeCompile = (sh) => {
          patch(sh);
          sh.uniforms.uCutA = uniforms[0];
          sh.uniforms.uCutB = uniforms.at(-1);
        };
        m.clippingPlanes = planes;
        m.clipIntersection = true;
        return m;
      },
      set(list) {
        planes.forEach((p, i) => {
          if (list) p.setComponents(...list[i]);
          else p.constant = 1e5;
          uniforms[i].value.set(p.normal.x, p.normal.y, p.normal.z, p.constant);
        });
      },
      planes,
    };
  }
  const headCut = ownCut([new T.Plane(new T.Vector3(-1, 0, 0), 1e5)]),
    dvcCut = ownCut([
      new T.Plane(new T.Vector3(1, 0, 0), 1e5),
      new T.Plane(new T.Vector3(0, 0, -1), 1e5),
    ]);
  // Плата или собранный узел из общего конструктора: миллиметры, лицо к +z.
  function mount(group, p, off, turn = [0, 0, 0]) {
    group.position.set(...V(p));
    group.rotation.set(...turn);
    group.scale.setScalar(0.001);
    lab.parts.push({ obj: group, base: group.position.clone(), off: new T.Vector3(...V(off)) });
    lab.machine.add(group);
    return group;
  }
  const kit = (o) => MachineKit.board({ traces: 0, px: 18, ...o });
  // Общий конструктор печатает одну сторону: обратную добавляем тонким слоем.
  function twoSided(group, back) {
    back.rotation.y = Math.PI;
    back.position.z = -0.86;
    group.add(back);
    return group;
  }
  function mainBoard() {
    const b = MachineKit.board({
      r: 38,
      seed: 31,
      px: 20,
      traces: 120,
      holes: [
        [-33, 0, 1.9],
        [33, 0, 1.9],
      ],
      name: 'Плата электроники',
    });
    b.qfp(-11, 8, { size: 12, n: 14, label: ['MCU', '16 бит'] })
      .crystal(-11, 21.5, { label: '3.6864' })
      .soic(7, -3, { n: 16, h: 6, label: ['HART', 'МОДЕМ'] })
      .soic(-19, -11, { n: 8, rot: 90, label: ['ЦАП', '4–20'] })
      .qfp(-5, -16, { size: 8, n: 9, label: ['ASIC', 'АЦП'] })
      .soic(7, 21, { n: 8, label: 'EEPROM' })
      .soic(7, 11, { n: 8, label: 'ИОН 2,5В' })
      .elcap(25, -13, { r: 3.8, h: 7, label: '47 µF' })
      .tant(14, -14, { label: '22' })
      .tant(14, -19, { label: '10' })
      .box(-27, 14, 6.4, 6, 2.4, 0x1b1e21, { label: 'VT1', ink: '#cfd6da' })
      .box(-27, 18.2, 5.4, 2.4, 0.7, 0xd3d8db, { metal: true })
      .header(23, 8, 6, { rows: 2, rot: 90, shroud: false, z: 21 })
      .header(0, 31, 3, { rows: 1, shroud: false, z: 7 })
      .header(0, -31, 3, { rows: 1, shroud: false, z: 7 })
      .text(0, 34.6, 'ALARM', 2)
      .text(0, -34.6, 'SECURITY', 2)
      .screw(-33, 0)
      .screw(33, 0)
      .fill(30);
    for (const x of [-33, 33]) b.post(x, 0, { h: 12.6 });
    const back = MachineKit.board({ r: 38, t: 0.1, seed: 44, px: 14, traces: 70 });
    back
      .box(0, -25.5, 18, 6.4, 3.2, 0x22272b)
      .text(0, -19, 'СЕНСОР', 2)
      .coil(0, 12, { size: 9, label: '470' })
      .soic(-15, 10, { n: 8, label: 'TVS' })
      .fill(14);
    for (const d of [-1, 1]) back.box(d * 8.8, -25.5, 1.6, 5, 4.2, 0xd8d2bc).cyl(d * 12, -8, 3, 3.6, 0x15181a);
    return twoSided(b.build(), back.build());
  }
  function displayBoard() {
    const b = MachineKit.board({ r: 33.5, color: 'blue', seed: 12, traces: 60, name: 'Плата ЖКИ' });
    b.soic(-2, 6, { n: 20, h: 6, label: ['ДРАЙВЕР', 'ЖКИ'] })
      .soic(-6, -10, { n: 8, label: 'РЕГ. 3 В' })
      .box(-23, 8, 6, 17, 6.4, 0x15181a)
      .fill(14);
    const g = b.build();
    g.traverse((o) => {
      if (!o.isMesh) return;
      const cut = (m) => {
        m = m.clone();
        m.clippingPlanes = headCut.planes;
        if (!m.transparent) m.side = T.DoubleSide;
        return m;
      };
      o.material = Array.isArray(o.material) ? o.material.map(cut) : cut(o.material);
    });
    return g;
  }
  // Залитый клеммный блок: три винта под шайбу, барьеры, выводы кабеля.
  function terminalBlock() {
    const a = 0.6,
      shape = new T.Shape(),
      ink = '#f1f3ee';
    shape.absarc(0, 0, 37, a, Math.PI - a, true);
    shape.closePath();
    const b = kit({ r: 37, t: 12, color: 'black', outline: shape, name: 'Клеммный блок' });
    b.box(0, 3, 39, 18, 5, 0x1d2225);
    for (const x of [-18.8, -6.3, 6.3, 18.8]) b.box(x, 3, 1.7, 18, 11, 0x23292d);
    for (const x of [-12.5, 0, 12.5])
      b.box(x, 2.5, 9.6, 14, 0.9, 0xcfd4d7, { z: 11, metal: true })
        .box(x, 4, 8.6, 8.6, 1.1, 0xb9c0c4, { z: 12.4, metal: true })
        .cyl(x, 4, 3.7, 2.2, 0xd9dde0, { z: 13.5, metal: true })
        .box(x, 4, 5.6, 0.9, 0.12, 0x1c2124, { z: 15.66 })
        .box(x, 4, 0.9, 5.6, 0.12, 0x1c2124, { z: 15.66 });
    b.text(-12.5, -10, '+', 6, ink)
      .text(0, -10, '−', 6, ink)
      .text(12.5, -10, '+', 6, ink)
      .text(-6.3, -15.5, 'PWR / COMM', 3.1, ink)
      .text(12.5, -15.5, 'TEST', 3.1, ink)
      .screw(-31.5, -1, { r: 3 })
      .screw(17.5, -27, { r: 3 });
    // Блок повёрнут назад, его +x — это −x корпуса: ввод с кабелем на половине, целой в разрезе.
    b.wire([[43, 15, 11], [35, 19, 14], [22, 19.5, 18.5], [4, 18, 20], [-9, 13, 18], [-12.5, 7.4, 14.4]], 0xd3382c, 1.15)
      .wire([[43, 12.4, 11], [35, 15.4, 14.5], [22, 15.8, 19.5], [8, 14.4, 19.5], [1, 11, 17], [0, 7.4, 14.4]], 0x262b33, 1.15);
    for (const x of [-12.5, 0]) b.box(x, 7.6, 3.4, 4, 0.8, 0xe0b75a, { z: 13.6, metal: true });
    return b.build();
  }
  const hBlue = headCut.wrap(M.paint({ color: 0x4681ad, roughness: 0.5 })),
    hMetal = headCut.wrap(M.stainless()),
    hDark = headCut.wrap(M.steelDark()),
    hBlack = headCut.wrap(M.rubber()),
    whole = (m) => {
      m.clippingPlanes = null;
      m.side = T.FrontSide;
      return m;
    },
    coal = whole(M.plastic({ color: 0x0f1214 })),
    pin = whole(M.brass()),
    ceramic = whole(M.ceramic()),
    bright = whole(M.steel());
  if (base) {
  // Rosemount 3051T, process connection at y = 44 mm
  const Shell = RoseShell(),
    skin = (n, g, m, p, o) => add(n, g.scale(0.001, 0.001, 0.001), m, p, 'y', o, true);
  const U = 100,
    up = [0, U, 0],
    HY = 181;
  disc('Трубопровод', pipeMat, [0, 0, 0], 31, 420, 'x', undefined, true, 25);
  for (let n of [-1, 1]) {
    disc('Сварной шов', metal, [n * 101, 0, 0], 32, 6, 'x', undefined, true, 25);
    disc('Хомут', dark, [n * 112, 0, 0], 35, 11, 'x', [0, -7, 0], true, 31);
    const side = [n * 24, U, 0];
    // Оба ввода открываются в клеммный отсек за перегородкой.
    disc('Проход ввода', hBlack, [n * 39.6, HY + 24, -22], 8.8, 3, 'x', up, true, 6);
    if (n < 0) {
      disc('Гайка ввода', hMetal, [-70.5, HY + 24, -22], 13, 8, 'x', side, true, 5, 6);
      disc('Муфта ввода', hDark, [-79.5, HY + 24, -22], 11, 10, 'x', side, true, 5, 8);
      disc('Кабель', coal, [-90, HY + 24, -22], 4.8, 44, 'x', side);
    } else {
      skin('Пробка', Shell.plug().rotateY(Math.PI), hMetal, [0, HY + 24, -22], side);
      disc('Гнездо пробки', hBlack, [79.4, HY + 24, -22], 6.9, 0.8, 'x', side, true, 0, 6);
    }
  }
  disc('Бобышка', metal, [0, 36, 0], 19, 21, 'y', undefined, true, 5);
  const bare = [disc('Штуцер', silver, [0, 56, 0], 13, 22, 'y', [0, 4, 0], false, 4)];
  const upper = lab.parts.length;
  bare.push(disc('Шестигранник', metal, [0, 73, 0], 22, 19, 'y', [0, 5, 0], true, 4, 6));
  // С блоком штуцер датчика показан с гнездом под резьбу блока.
  const socket = disc('Шестигранник', metal, [0, 73, 0], 22, 19, 'y', [0, 5, 0], true, 10.5, 6);
  lathe(
    'Модуль сенсора',
    silver,
    [0, 0, 0],
    [
      [4, 82],
      [21, 82],
      [24, 87],
      [24, 118],
      [21, 122],
      [19, 122],
      [19, 89],
      [4, 89],
    ],
    [0, 9, 0],
    true,
  );
  disc('Мембрана', gold, [0, 90, 0], 18, 1, 'y', [0, 44, 0]);
  disc('Чувствительный элемент', dark, [0, 97, 0], 14, 11, 'y', [0, 50, 0]);
  for (let n of [-1, 0, 1]) disc('Гермоввод', pin, [n * 6, 107, 4], 0.7, 11, 'y', [0, 50, 0]);
  {
    // Плата сенсорного модуля: АЦП и память характеристик, шлейф к плате электроники.
    const b = MachineKit.board({ r: 17.5, color: 'blue', seed: 5, px: 24, traces: 40, name: 'Плата сенсора' });
    b.qfp(-6, -4, { size: 8, n: 9, label: ['АЦП', '24 бит'] })
      .soic(7, -6, { n: 8, label: 'ПАМЯТЬ' })
      .ffc(0, 9, 11, { rot: 180, pitch: 1.05 })
      .res(12, 3, { label: 't°' })
      .fill(6)
      .ribbon([[0, 10.6, 2.4], [0, 10, 6], [0, 2, 11], [0, -5, 17], [0, -6, 26], [0, -8, 36], [0, -10.4, 43]], 12);
    mount(b.build(), [0, 112, 0], [0, 60, 0], [-Math.PI / 2, 0, 0]);
  }
  skin('Горловина', Shell.neck(HY, 26, 118.5, 14), hBlue, [0, 0, 0], up);
  disc('Фиксатор', hDark, [0, 121, 0], 24, 3, 'y', up, true, 18);
  box('Внутренняя заглушка шлейфа', coal, [0, 137, 6.4], 20, 13, 11, 2, up);
  // Двухкамерный корпус: +z — электроника и ЖКИ, −z — клеммы, между ними перегородка.
  skin('Корпус', Shell.body(), hBlue, [0, HY, 0], up);
  for (let n of [-1, 1]) {
    const o = [0, U, n > 0 ? 112 : -104];
    disc('Уплотнение', hBlack, [0, HY, n * 41.3], 46, 1.6, 'z', up, true, 42);
    skin('Крышка', Shell.lid(n > 0), hBlue, [0, HY, 0], o);
    skin('Рёбра крышки', Shell.ribs(), hBlue, [0, HY, n * 49.5], o);
    if (n < 0) continue;
    add('Воронка окна', Shell.funnel().scale(0.001, 0.001, 0.001), headCut.wrap(M.plastic({ color: 0x0b0d0f })), [0, HY, 0], 'z', o, true);
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    Shell.rim(c.getContext('2d'));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    skin('Надпись крышки', new T.RingGeometry(38, 49.4, 96, 1), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, clippingPlanes: headCut.planes }), [0, HY, 65.62], o);
  }
  skin('Табличка', Shell.tag(), hMetal, [0, HY + 53.5, -3.5], up);
  for (let x of [-12, 12]) {
    disc('Проходной изолятор', ceramic, [x, HY - 8, -4], 4.6, 10.6, 'z', up);
    disc('Проходной штырь', pin, [x, HY - 8, -0.4], 1.2, 21, 'z', up);
  }
  disc('Винт заземления', bright, [2, HY + 29, -11], 4.6, 7, 'z', up);
  box('Шлиц', coal, [2, HY + 29, -14.7], 7, 1, 0.3, 0.1, up);
  mount(terminalBlock(), [0, HY, -15.2], [0, U, -46], [0, Math.PI, 0]);
  mount(mainBoard(), [0, HY, 14], [0, U, 46]);
  const display = [0, U, 76];
  mount(displayBoard(), [0, HY, 37], display, [0, Math.PI, 0]).userData.screen = true;
  disc('Рамка ЖКИ', headCut.wrap(M.plastic({ color: 0x14181b })), [0, HY, 42.8], 37.5, 9.6, 'z', display, true);
  {
    // Лицевая панель ЖКИ с гнёздами перемычек сверху и снизу.
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = c.height = 512;
    g.fillStyle = '#151d23';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#55636c';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(256, 256, 247, 0, 7);
    g.stroke();
    g.fillStyle = '#070b0e';
    g.fillRect(60, 142, 392, 228);
    g.fillStyle = '#dde6ea';
    g.textAlign = 'center';
    g.font = 'bold 24px Arial';
    g.fillText('ALARM', 256, 118);
    g.fillText('SECURITY', 256, 412);
    g.fillText('HI', 178, 60);
    g.fillText('LO', 336, 60);
    g.fillText('ON', 178, 472);
    g.fillText('OFF', 338, 472);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    add(
      'Панель ЖКИ',
      new T.CircleGeometry(mm(35.6), 64),
      new T.MeshBasicMaterial({ map, toneMapped: false, clippingPlanes: headCut.planes }),
      [0, HY, 47.75],
      'y',
      display,
      true,
    );
  }
  for (let d of [-1, 1]) {
    box('Перемычка', headCut.wrap(M.plastic({ color: 0x2a6fd6 })), [1.3 * d, HY + 28.5 * d, 50], 5, 2.6, 4.4, 0.4, display);
    disc('Винт ЖКИ', hMetal, [32.5 * d, HY, 48.4], 2.7, 2.4, 'z', display, true);
  }
  const lcd = textPlate([0, HY, 48.2], 51, 27, display, true);
  lab.parts.at(-1).obj.material.clippingPlanes = headCut.planes;
  const call = ['ЖКИ', 0, 203, 48, display];
  // Вентильный блок Rosemount 306 между трубой и датчиком. Размеры и места вентилей: 00813-0100-4733 NB, с. 3, 24, 25.
  const raised = new Set(lab.parts.slice(upper)),
    block = Manifold306({ T, M, G, mm, V, lab, add, disc, cut: headCut, socket });
  let mf = 0;
  const seat306 = (n) => {
    mf = n;
    bare.forEach((o) => (o.visible = !(o.userData.hidden = !!n)));
    const H = block.show(n);
    const info = lab0.info;
    info.height = 0.322 + H * 0.001;
    info.center = 0.096 + H * 0.0005;
    info.calls = [
      [call[0], 0, 203 + H, 48, display],
      ['Клеммы', -30, 158 + H, -30, [0, U, -46], true],
      ['Сенсор', 0, 97 + H, 14, [0, 50, 0]],
      ...(n ? block.calls(n) : [['Штуцер', 0, 60, 8, [0, 4, 0]]]),
    ];
    info.poses.forEach((q) => (q.y = 0.181 + H * 0.001));
    info.lift = H * 0.001;
  };
  const lab0 = lab;
  lab.info = {
    height: 0.322, center: 0.096, spread: 1.36, rise: 0.05, side: -1,
    azimuth: (st) => (st.explode ? 0.8 : st.cut ? 0.9 : 0.37),
    calls: [],
    lift: 0,
    callName: (name, st) => (st.cut && name === 'ЖКИ' ? 'Плата' : name),
    modes(st) {
      headCut.set(st.cut ? [[-1, 0, 0, 1e-4]] : null);
      lab0.info.calls[0][3] = st.cut ? 16 : 48;
    },
    off: () => headCut.set(null),
    miss: (p) => p.y < 120 + lab0.info.lift * 1000,
    fit(s) {
      if (s.mf === mf) return false;
      seat306(s.mf);
      return true;
    },
    shift: (p) => (raised.has(p) ? lab0.info.lift : 0),
    poses: [{ x: 0, y: 0.181, z: 0, az: 0.8, ph: 1.4, rad: 0.33 }, { x: 0, y: 0.181, z: 0, az: 2.35, ph: 1.4, rad: 0.33 }],
    key: (s) => s.pv.toFixed(0) + s.u + (s.mf ? [s.mf, s.iso, s.bleed, s.pc.toFixed(0), s.p, s.turn?.at('iso').toFixed(4), s.turn?.at('bleed').toFixed(4)] : ''),
    update(s) {
      const u = { bar: 1e5, kPa: 1000, MPa: 1e6 }[s.u];
      if (s.mf) block.update(s);
      return lcd((s.pv / u).toFixed(s.u === 'MPa' ? 3 : 2), s.u) || !!s.mf;
    },
  };
  seat306(0);
  // Generic single-acting valve. Seat datum 0 mm, stem, plate and plug coupled.
  lab = labs[1];
  for (let n of [-1, 1]) {
    disc('Трубопровод', pipeMat, [n * 340, 0, 0], 49, 310, 'x', [n * 75, 0, 0], true, 41);
    disc('Патрубок', grey, [n * 115, 0, 0], 56, 115, 'x', [n * 17, 0, 0], true, 40);
    for (let x of [165, 190])
      disc(
        'Фланец',
        x === 165 ? grey : metal,
        [n * x, 0, 0],
        90,
        24,
        'x',
        [n * (x === 165 ? 18 : 75), 0, 0],
        true,
        41,
      );
    bolts([n === 1 ? 202 : -217, 0, 0], 8, 71, 11, 15, 'x', [n * 80, 0, 0]);
    box('Стойка', green, [n * 73, 261, 0], 31, 252, 46, 6, [n * 65, 24, 0], true);
  }
  lathe(
    'Корпус клапана',
    grey,
    [0, 0, 0],
    [
      [0, -86],
      [42, -86],
      [79, -61],
      [91, -20],
      [91, 35],
      [69, 69],
      [69, 91],
      [56, 91],
      [56, 62],
      [73, 30],
      [73, -35],
      [39, -70],
      [0, -70],
    ],
    [0, -18, 0],
    true,
  );
  disc('Седло', gold, [0, -6, 0], 58, 12, 'y', [0, -4, 0], false, 29);
  disc('Крышка клапана', metal, [0, 106, 0], 84, 30, 'y', [0, 14, 0], true, 14);
  bolts([0, 121, 0], 8, 66, 9, 13, 'y', [0, 17, 0]);
  disc('Сальник', silver, [0, 139, 0], 44, 36, 'y', [0, 22, 0], true, 12);
  disc('Опора', green, [0, 150, 0], 89, 21, 'y', [0, 20, 0], true, 36);
  let moving = [];
  function move(o) {
    moving.push(lab.parts.at(-1));
    return o;
  }
  move(disc('Плунжер', silver, [0, 14, 0], 35, 28, 'y', [0, 8, 0]));
  move(disc('Шток', silver, [0, 239, 0], 11, 422, 'y', [0, 8, 0]));
  move(box('Указатель хода', red, [0, 248, 3], 79, 19, 38, 3, [0, 10, 0]));
  box('Шкала', white, [-52, 267, 24], 22, 70, 3, 1, [-45, 20, 4]);
  for (let y = 248; y <= 286; y += 9.5) box('Деление', black, [-49, y, 26], 15, 2, 1, 0.25, [-45, 20, 4]);
  disc('Опора привода', green, [0, 380, 0], 104, 37, 'y', [0, 36, 0], true, 15);
  lathe(
    'Нижняя камера',
    green,
    [0, 0, 0],
    [
      [12, 388],
      [96, 388],
      [150, 417],
      [166, 454],
      [192, 454],
      [192, 465],
      [155, 465],
      [141, 425],
      [91, 399],
      [12, 399],
    ],
    [0, 40, 0],
    true,
  );
  lathe(
    'Кожух пружины',
    green,
    [0, 0, 0],
    [
      [192, 466],
      [192, 478],
      [165, 478],
      [147, 558],
      [116, 601],
      [62, 619],
      [0, 619],
      [0, 606],
      [61, 606],
      [108, 590],
      [135, 554],
      [155, 466],
    ],
    [0, 125, 0],
    true,
  );
  bolts([0, 478, 0], 20, 179, 9, 12, 'y', [0, 132, 0]);
  disc('Крепление пружины', dark, [0, 600, 0], 83, 12, 'y', [0, 102, 0]);
  const spring = add('Пружина', G.spring(0.062, 0.009, 5, 0.134, 180), silver, [0, 460, 0], 'y', [0, 64, 0]);
  move(disc('Тарелка привода', metal, [0, 454, 0], 108, 12, 'y', [0, 55, 0]));
  move(disc('Диафрагма', black, [0, 445, 0], 110, 6, 'y', [0, 50, 0]));
  let flex = add(
    'Гибкий край',
    G.lathe(
      [
        [0.108, 0.442],
        [0.154, 0.462],
        [0.16, 0.464],
        [0.16, 0.469],
        [0.154, 0.467],
        [0.108, 0.448],
      ],
      64,
    ),
    black,
    [0, 0, 0],
    'y',
    [0, 48, 0],
  );
  let arr = flex.geometry.attributes.position,
    orig = arr.array.slice();
  // DVC front 148 x 132 mm with terminal compartment and gauges
  const o = [92, 20, 42],
    step = (z, x = 0, y = 0) => [o[0] + x, o[1] + y, o[2] + z],
    dvcDark = dvcCut.wrap(M.paint({ color: 0x3a434a, roughness: 0.6, clearcoat: 0.15 })),
    dvcGrey = dvcCut.wrap(M.paint({ color: 0x74828b })),
    castF = whole(M.aluminium({ color: 0x9aa6ad, roughness: 0.6 })),
    CX = 147,
    CY = 263;
  // Рамка корпуса: прямоугольник со скруглением и окном, вытянутый по z.
  function frame(n, m, x, y, z, w, h, d, r, wall, off) {
    const path = (P, W, H, q) => {
      P.moveTo(-W / 2 + q, -H / 2);
      P.lineTo(W / 2 - q, -H / 2);
      P.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + q);
      P.lineTo(W / 2, H / 2 - q);
      P.quadraticCurveTo(W / 2, H / 2, W / 2 - q, H / 2);
      P.lineTo(-W / 2 + q, H / 2);
      P.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - q);
      P.lineTo(-W / 2, -H / 2 + q);
      P.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + q, -H / 2);
      return P;
    };
    const shape = path(new T.Shape(), mm(w), mm(h), mm(r));
    if (wall) shape.holes.push(path(new T.Path(), mm(w - 2 * wall), mm(h - 2 * wall), mm(Math.max(1, r - wall))));
    const g = new T.ExtrudeGeometry(shape, { depth: mm(d), bevelEnabled: false, curveSegments: 8 });
    return add(n, g, m, [x, y, z], 'y', off, true);
  }
  box('Кронштейн', metal, [103, 263, 20], 98, 74, 23, 3, [52, 20, 0]);
  frame('Задняя стенка DVC6200', dvcDark, CX, CY, 29.5, 148, 132, 8.5, 9, 0, o);
  frame('Корпус DVC6200', dvcDark, CX, CY, 38, 148, 132, 86, 9, 7, o);
  // Основание модуля с пневмоканалами; на нём плата, I/P, реле и манометры.
  {
    const b = kit({ w: 130, h: 114, t: 12, color: 'black', px: 8, name: 'Основание модуля' });
    b.box(0, 0, 130, 114, 0.6, 0x7e8b93, { z: 6 });
    for (const x of [-59, 59]) for (const y of [-51, 51]) b.cyl(x, y, 4.4, 3.4, 0xc9cfd3, { z: 6.6, metal: true }).cyl(x, y, 2, 0.1, 0x15191c, { z: 9.98 });
    b.box(-18, 27, 90, 60, 19, 0x1d2327, { z: 6.6 }).box(-18, 27, 84, 54, 0.4, 0x2c343a, { z: 25.5 });
    mount(b.build(), [CX, CY, 58], step(70));
  }
  {
    const b = MachineKit.board({ w: 86, h: 56, seed: 23, px: 16, traces: 130, holes: [[-39, 24, 1.8], [39, 24, 1.8], [-39, -24, 1.8], [39, -24, 1.8]], name: 'Плата PWB' });
    b.qfp(-8, 8, { size: 13, n: 14, label: ['MCU', '32 бит'] })
      .crystal(-8, 21, { label: '7.3728' })
      .soic(12, 12, { n: 16, h: 6, label: ['HART', 'МОДЕМ'] })
      .soic(11, 0, { n: 8, label: ['ЦАП', 'I/P'] })
      .soic(-25, 9, { n: 8, label: 'EEPROM' })
      .soic(-25, 0, { n: 8, label: ['АЦП', 'ХОД'] })
      .elcap(28, 0, { r: 4, h: 8, label: '100 µF' })
      .coil(29, 14, { size: 8, label: '221' })
      .tant(-26, -8, { label: '22' })
      .dip(-6, -10, 2, { on: [0, 1] })
      .text(-6, -16.2, 'PT-PT / MULTI', 1.8)
      .box(-22, 20, 8, 8, 5, 0xdfe3e4, { label: 'P ПИТ', ink: '#26323a' })
      .box(-33, 20, 8, 8, 5, 0xdfe3e4, { label: 'P ВЫХ', ink: '#26323a' })
      .plug(-31, -20, 2, { wires: [0xd3382c, 0x262b33], path: [[-39, -20, 17], [-45, -18, 14], [-49, -10, 6], [-50, 3, -8]] })
      .text(-31, -15, 'LOOP', 1.9)
      .plug(8, -20, 2, { wires: [0xe9c12f, 0x2f7fe0], path: [[2, -24, 17], [-8, -31, 15], [-19, -39, 9], [-24, -46, 4]] })
      .text(8, -15, 'I/P', 1.9)
      .plug(27, -20, 3, { wires: [0xd3382c, 0xe8ecee, 0x2f9e58], path: [[33, -24, 17], [40, -30, 10], [43, -34, -6], [43, -34, -26]] })
      .text(27, -15, 'ДАТЧИК ХОДА', 1.9)
      .fill(26);
    for (const x of [-39, 39]) for (const y of [-24, 24]) b.screw(x, y, { r: 2.6 });
    mount(b.build(), [CX - 18, CY + 27, 86], step(170, 0, 24));
  }
  {
    // Преобразователь I/P: катушка, сопло-заслонка под крышкой, фильтр воздуха.
    const b = kit({ w: 40, h: 40, t: 5, color: 'black', name: 'Преобразователь I/P' });
    b.box(0, 0, 38, 38, 9, 0xa9b3b9, { metal: true })
      .cyl(-2, 5, 12.5, 13, 0xc4ccd0, { z: 11.5, metal: true })
      .cyl(-2, 5, 10.6, 0.7, 0xb5622b, { z: 24.5 })
      .cyl(-2, 5, 6, 1.6, 0xd9dee1, { z: 24.8, metal: true })
      .cyl(-2, 5, 1.5, 1.2, 0x15191c, { z: 26 })
      .box(0, -13.6, 26, 7, 3, 0x20272b, { z: 11.5, label: 'I / P', ink: '#e8eef1' })
      .cyl(14.5, 0, 2.6, 5, 0xd9b54a, { z: 11.5, metal: true });
    for (const x of [-15, 15]) for (const y of [-15.5, 15.5]) b.cyl(x, y, 2.4, 2, 0x363d42, { z: 11.5, metal: true });
    b.box(-6, 17, 9, 3.6, 5, 0xf1efe4, { z: 13 });
    mount(b.build(), [CX - 42, CY - 32, 67.2], step(118, 0, -14));
  }
  {
    // Пневмореле: корпус с крышкой, регулировочный диск, каналы ПИТ / A / B.
    const b = kit({ w: 48, h: 42, t: 5, color: 'black', name: 'Пневмореле' });
    b.box(0, 0, 46, 40, 14, 0x8d989f, { metal: true })
      .box(0, 0, 40, 34, 8, 0xe5e8e7, { z: 16.5 })
      .box(0, 11.5, 32, 7, 0.1, 0xe5e8e7, { z: 24.5, label: 'ПНЕВМОРЕЛЕ', ink: '#22303a' })
      .cyl(0, -3, 9.6, 4, 0x2a3136, { z: 24.5 })
      .cyl(0, -3, 7.8, 0.3, 0xc9cfd3, { z: 28.5, metal: true })
      .box(0, -3, 12, 1.6, 0.2, 0x15191c, { z: 28.8 });
    for (const x of [-20.6, 20.6]) for (const y of [-17.4, 17.4]) b.cyl(x, y, 2.2, 2.4, 0x363d42, { z: 16.5, metal: true });
    mount(b.build(), [CX + 5, CY - 32, 67.2], step(118, 8, -14));
  }
  // Крышка модуля и паспортная табличка.
  const lid = step(250, -6, -104);
  frame('Крышка DVC', dvcGrey, CX, CY, 124, 148, 132, 20, 11, 7, lid);
  frame('Лист крышки', dvcGrey, CX, CY, 143.5, 148, 132, 5.5, 11, 0, lid);
  frame('Накладка', dvcDark, 129, CY, 148.8, 92, 96, 7, 9, 0, lid);
  textPlate([129, 263, 156], 80, 34, lid, false)('FIELDVUE', 'FISHER   DVC6200');
  lab.parts.at(-1).obj.material.clippingPlanes = dvcCut.planes;
  lab.parts.at(-1).obj.material.clipIntersection = true;
  for (let x of [-67, 67])
    for (let y of [-59, 59]) disc('Винт крышки', dvcCut.wrap(M.steel()), [CX + x, CY + y, 150], 4, 4, 'z', lid, true, 0, 6);
  // Манометры стоят на модуле и выходят через крышку.
  const dial = (() => {
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = c.height = 256;
    g.fillStyle = '#f7f8f4';
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    g.strokeStyle = g.fillStyle = '#1b262d';
    for (let i = 0; i <= 20; i++) {
      const a = ((i / 20) * 270 - 225) * (Math.PI / 180);
      g.lineWidth = i % 5 ? 3 : 6;
      g.beginPath();
      g.moveTo(108 * Math.cos(a), 108 * Math.sin(a));
      g.lineTo((i % 5 ? 92 : 84) * Math.cos(a), (i % 5 ? 92 : 84) * Math.sin(a));
      g.stroke();
    }
    g.textAlign = 'center';
    g.font = 'bold 34px Arial';
    g.fillText('бар', 0, 78);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map });
  })();
  const gauges = step(120, 96);
  for (let y of [226, 263, 300]) {
    disc('Штуцер манометра', pin, [198, y, 107], 4, 86, 'z', gauges);
    disc('Гайка манометра', bright, [198, y, 72], 8, 10, 'z', gauges, false, 0, 6);
    disc('Манометр', silver, [198, y, 155], 17, 11, 'z', gauges, false, 0);
    add('Шкала прибора', new T.CircleGeometry(mm(14.8), 40), dial, [198, y, 160.7], 'y', gauges);
    box('Стрелка', coal, [198, y, 161.4], 1.4, 17, 0.8, 0.3, gauges).rotation.z = y / 13;
    disc('Ось стрелки', pin, [198, y, 161.6], 1.8, 1.2, 'z', gauges);
  }
  // Клеммная коробка: отдельный отсек, LOOP и TALK, внутренний винт заземления.
  const tbox = step(0, -26),
    TX = 41,
    TY = 293;
  const pot = (n, m, pts, off) => {
    const q = lathe(n, m, [TX, TY, 0], pts, off, true);
    q.rotation.x = Math.PI / 2;
    return q;
  };
  pot('Клеммная коробка', dvcDark, [[0, 50], [35, 50], [36, 51], [36, 118], [31, 118], [31, 57], [0, 57]], tbox);
  pot('Крышка клемм', dvcGrey, [[0, 134], [35, 134], [37, 132], [37, 118.3], [31.5, 118.3], [31.5, 128], [0, 128]], step(120, -30, -118));
  disc('Переход коробки', dvcDark, [74, TY - 14, 76], 8, 14, 'x', o, true, 4);
  {
    const b = kit({ r: 30, t: 5, color: 'black', px: 22, name: 'Клеммная плата' });
    b.terminal(0, 4, 4, { pitch: 9, depth: 14, z: 12, color: 0x2b3338, wires: [0xd3382c, 0x262b33] })
      .text(-13.5, 15, '+', 5)
      .text(-4.5, 15, '−', 5)
      .text(4.5, 15, '+', 5)
      .text(13.5, 15, '−', 5)
      .text(-9, 20.5, 'LOOP', 3.6)
      .text(9, 20.5, 'TALK', 3.6)
      .cyl(20, -13, 4, 4, 0x4b9b5b, { metal: true })
      .box(20, -13, 6, 1, 0.1, 0x15191c, { z: 6.5 })
      .wire([[-13.5, -10, 6.6], [-13, -16, 8], [-6, -22, 9], [-2, -30, 6]], 0xd3382c, 1.5)
      .wire([[-4.5, -10, 6.6], [-4, -16, 9], [0, -22, 9], [2, -30, 6]], 0x262b33, 1.5)
      .screw(-25, 0, { r: 2.6 })
      .screw(25, 3, { r: 2.6 });
    mount(b.build(), [TX, TY, 68], step(84, -34));
  }
  disc('Ввод кабеля', dvcCut.wrap(M.stainless()), [TX, TY - 40, 76], 12, 14, 'y', tbox, true, 5, 6);
  disc('Кабель петли', coal, [TX, TY - 56, 76], 5, 40, 'y', tbox);
  // Датчик положения без механической связи: магниты на штоке, датчик Холла в корпусе.
  box('Датчик положения', coal, [62.5, 226, 42], 22, 38, 16, 2, o);
  box('Окно датчика', ceramic, [51.2, 226, 42], 0.8, 26, 9, 0.2, o);
  move(box('Держатель магнитов', castF, [41, 248, 29], 9, 13, 24, 1, [0, 10, 0]));
  for (let n of [-1, 1])
    move(box('Магнит', whole(M.paint({ color: n > 0 ? 0xc8372d : 0x2d62b8 })), [41, 226 + n * 14, 42], 9, 27.5, 11, 1, [0, 10, 0]));
  tube(
    [
      [218, 286, 62],
      [250, 306, 62],
      [245, 367, 62],
      [159, 397, 62],
      [109, 415, 56],
    ],
    5,
    silver,
    o,
  );
  disc('Фитинг', gold, [222, 286, 62], 11, 22, 'x', o, false, 0, 6);
  lab.info = {
    height: 0.857, center: 0.26, spread: 1.22, rise: 0.057, side: 1,
    azimuth: (st) => (st.explode ? -0.8 : -0.31),
    calls: [['Привод', 0, 522, 90, [0, 125, 0]], ['Шток', 0, 214, 10, [0, 8, 0]], ['DVC6200', 129, 292, 90, step(170, 0, 24)], ['Седло', 0, 0, 0, [0, -4, 0]]],
    // У позиционера снята передняя часть до z = 60 мм, манометры справа остаются в крышке.
    modes: (st) => dvcCut.set(st.cut ? [[1, 0, 0, mm(-177)], [0, 0, -1, mm(60)]] : null),
    off: () => dvcCut.set(null),
    miss: (p) => p.x < 5 || p.y < 180 || p.y > 340 || p.z < 25,
    poses: [{ x: 0.139, y: 0.263, z: 0.085, az: -0.2, ph: 1.36, rad: 0.4 }, { x: 0.045, y: 0.286, z: 0.08, az: -0.12, ph: 1.36, rad: 0.23 }],
    key: (s) => s.x.toFixed(5),
    update(s) {
      const d = s.x || 0;
      spring.scale.y = (0.134 - d) / 0.134;
      for (let j = 0; j < arr.count; j++)
        arr.array[3 * j + 1] = orig[j * 3 + 1] + d * clamp((0.154 - Math.hypot(orig[j * 3], orig[j * 3 + 2])) / 0.046);
      arr.needsUpdate = true;
      flex.geometry.computeVertexNormals();
      return true;
    },
    shift: (p, s) => (moving.includes(p) || p.obj === spring ? s.x || 0 : 0),
  };
  }
  builders.forEach((build, n) => {
    lab = labs[(base ? 2 : 0) + n];
    lab.info = build({ T, M, G, mm, V, add, disc, box, lathe, bolts, tube, mount, kit, textPlate, whole, ownCut, cam, canvas, parts: ((own) => () => own.parts)(lab), group: lab.machine, last: () => lab.parts.at(-1) });
  });
  let which = -1,
    dirty = true,
    last = '',
    states = { cut: false, explode: false, xray: false, labels: false },
    labels = [];
  const center = new T.Vector3();
  // Камера: азимут, угол места, наклон кадра и расстояние до center в метрах.
  let orbit = { az: 0, el: 0.14, ro: 0, rad: 1 };
  let near = 0,
    tap = null;
  function turn() {
    hand.aim(center.x, center.y, center.z, orbit.rad);
    cam.updateProjectionMatrix();
    dirty = true;
  }
  const sharp = MachineKit.sharp(),
    hand = MachineKit.hand(canvas, {
      grab: () => swing.stop(),
      rig: {
        camera: cam,
        unit: 1,
        root: () => labs[which]?.machine,
        // zoom здесь — единица, делённая на расстояние; исходный кадр помнит rest.
        base: () => 1,
        whole: () => rest.rad,
        mid: () => rest,
        span: () => rest.rad * 0.36,
        home: () => camera(),
        get: () => ({ az: orbit.az, el: orbit.el, ro: orbit.ro, zoom: 1 / orbit.rad, x: center.x, y: center.y, z: center.z }),
        set(p) {
          place({ ...p, rad: 1 / p.zoom });
        },
      },
    });
  let rest = { x: 0, y: 0, z: 0, rad: 1, az: 0, el: 0 };
  let down = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) down = 0;
    tap = down++ ? null : e;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 6) tap = null;
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => (down = Math.max(0, down - 1)));
  // Нажатие на прибор в разрезе приближает электронику, повторное — отсек клемм, третье — общий вид.
  const ray = new T.Raycaster();
  // Вентиль под пальцем: одиночное касание не двигает камеру, двойное крутит вентиль.
  const knobs = onValve && ValvePick({ canvas, camera: cam, root: () => labs[which].machine, key: (o) => o.userData.valve });
  canvas.addEventListener('pointerup', (e) => {
    if (!tap) return;
    if (knobs?.find(e)) return void ((tap = null), knobs.guard());
    if (!states.cut || states.explode) return;
    tap = null;
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
      cam,
    );
    const hit = ray.intersectObject(labs[which].machine, true)[0];
    if (!hit) return;
    const p = hit.point.multiplyScalar(1000);
    const { miss, poses } = labs[which].info;
    if (!poses || miss(p)) return;
    if (near === 2) return camera(true);
    const next = near + 1,
      before = pose(),
      wide = Math.max(1, 1 / cam.aspect);
    const to = poses[near];
    swing.start(before, { x: to.x, y: to.y, z: to.z, az: to.az, el: Math.PI / 2 - to.ph, ro: 0, rad: to.rad * wide });
    near = next;
    dirty = true;
  });
  MachineKit.guard(canvas, {
    renderer: r,
    scene,
    light: 'hart',
    redraw() {
      dirty = true;
      last = '';
    },
  });
  const spread = MachineKit.tween(),
    swing = MachineKit.glide();
  const place = ({ x, y, z, az, el, ro = 0, rad }) => {
    center.set(x, y, z);
    orbit = { az, el, ro, rad };
    turn();
  };
  const pose = () => ({ x: center.x, y: center.y, z: center.z, ...orbit });
  function camera(smooth = false) {
    if (which < 0) return;
    const before = pose();
    swing.stop();
    hand.stop();
    const { info } = labs[which];
    let h = info.height,
      ctr = info.center;
    if (states.explode) {
      h *= info.spread;
      ctr += info.rise;
    }
    let dist = (h / 2 / Math.tan((13 * Math.PI) / 180)) * Math.max(1, (document.body.classList.contains('fr') ? 0.64 : 0.95) / cam.aspect);
    const across = info.across || 0; // середина кадра в стороне от оси прибора
    center.set(across, ctr, 0);
    rest = { x: across, y: ctr, z: 0, rad: dist };
    orbit = { az: info.azimuth(states), el: info.elevation ?? 0.137, ro: 0, rad: dist };
    rest.az = orbit.az;
    rest.el = orbit.el;
    near = 0;
    turn();
    if (smooth) {
      swing.start(before, pose());
      place(before);
    }
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    cam.aspect = host.clientWidth / host.clientHeight;
    cam.updateProjectionMatrix();
    r.setSize(host.clientWidth, host.clientHeight, false);
    // Ракурс, выбранный пользователем, при смене размера сцены остаётся.
    const off = Math.hypot(center.x - rest.x, center.y - rest.y, center.z - rest.z) / rest.rad;
    [orbit.rad / rest.rad - 1, orbit.az - rest.az, orbit.el - rest.el, orbit.ro || 0, off].some((v) => Math.abs(v) > 0.02) ? turn() : camera();
  }
  new ResizeObserver(() => {
    resize();
    refresh();
  }).observe(host);

  function modes() {
    if (which < 0) return;
    lab = labs[which];
    section(states.cut, lab.info.side);
    labs.forEach((l) => l !== lab && l.info.off?.());
    lab.info.modes?.(states);
    for (let p of lab.parts) {
      let m = p.obj;
      if (m.userData.outer) {
        m.userData.orig ??= m.material;
        if (states.xray) {
          m.userData.ghostmat ??= new T.MeshStandardMaterial({
            color: 0x70cfff,
            transparent: true,
            opacity: 0.125,
            depthWrite: false,
            roughness: 0.29,
            metalness: 0.28,
            clippingPlanes: m.material.clippingPlanes,
            clipIntersection: true,
          });
          m.material = m.userData.ghostmat;
        } else m.material = m.userData.orig;
      }
      if (m.userData.screen) m.visible = !states.xray;
    }
    for (let el of labels) el.remove();
    labels = states.labels
      ? lab.info.calls.map(([name, , , , , hidden]) => {
          let x = document.createElement('div');
          x.className = 'call';
          x.textContent = lab.info.callName ? lab.info.callName(name, states) : name;
          // Клеммы видны только на разрезе и в разносе; 'cut' — только на разрезе, 'whole' — только на целом приборе.
          x.hidden = hidden === 'whole' ? !!(states.cut || states.explode) : !!hidden && !states.cut && (hidden === 'cut' || !states.explode);
          host.append(x);
          return x;
        })
      : [];
    for (const b of tools.children)
      if (b.id in states || b.id === 'solid') b.setAttribute('aria-pressed', b.id === 'solid' ? !(states.cut || states.xray || states.explode) : states[b.id]);
    dirty = true;
    last = '';
  }
  function reset() {
    for (let k in states) states[k] = false;
    modes();
    camera();
  }
  // Строка миниатюр одна на все стенды: иконки CIIcons из core/shell.js.
  const looks = ['cut', 'xray', 'explode'];
  for (const [k, id, t] of [
    ['solid', 'solid', '3D'],
    ['cut', 'cut', 'Разрез'],
    ['xray', 'xray', 'Рентген'],
    ['explode', 'explode', 'Разнести'],
    ['labels', 'labels', 'Подписи'],
    ['parts', 'details', 'Детали'],
  ]) {
    const b = document.createElement('button');
    b.innerHTML = CIIcons.svg(k) + '<span>' + t + '</span>';
    b.id = id;
    b.onclick = () => {
      if (k === 'parts') return host.querySelector('.partsBtn').click();
      const before = states.explode || states.cut,
        on = k !== 'solid' && !states[k];
      if (k !== 'labels') for (const n of looks) states[n] = false;
      if (k !== 'solid') states[k] = on;
      modes();
      if (k !== 'labels' && (before || states.explode || states.cut)) camera(true);
      refresh();
    };
    tools.append(b);
  }
  // Кнопки камеры поверх сцены.
  const bar = MachineKit.viewBar(hand);
  host.parentElement.append(bar, bar.note);
  function update(i, s) {
    if (MachineKit.inspecting) return;
    if (which !== i) {
      hand.clear();
      which = i;
      inspector.clear();
      labs.forEach((l, n) => (l.machine.visible = n === i));
      resize();
      modes();
      camera();
    }
    // Сцена сама сообщает о смене исполнения: кадр ставится заново
    if (labs[which].info.fit?.(s)) {
      inspector.clear();
      modes();
      camera();
      last = '';
    }
    if (!host.clientHeight || !host.clientWidth) return;
    const moved = swing.step(),
      out = spread.step(states.explode);
    if (moved) place(moved);
    const led = hand.step();
    if (sharp.step(led || !!moved || hand.moving || hand.held || spread.active)) {
      r.setPixelRatio(sharp.ratio);
      dirty = true;
    }
    if (spread.active) {
      last = '';
      dirty = true;
    }
    const { info } = labs[which],
      still = bare(),
      key = still + info.key(s);
    if (last !== key) {
      dirty = info.update(still ? { ...s, view: ' ', pulse: false } : s, out) || dirty || !last;
      for (let p of labs[which].parts) {
        p.obj.position.copy(p.base).addScaledVector(p.off, out);
        if (info.shift) p.obj.position.y += info.shift(p, s);
      }
      last = key;
    }
    if (!dirty) return;
    cam.updateMatrixWorld();
    r.render(scene, cam);
    dirty = false;
    labels.forEach((el, j) => {
      let [, x, y, z, off, , side] = labs[which].info.calls[j],
        v = new T.Vector3(...V([x + off[0] * out, y + off[1] * out, z + off[2] * out])).project(cam);
      // side: −1 — подпись слева от детали, 0 — слева, если справа ей нет места. --lead — длина выноски до самой детали.
      const X = ((v.x + 1) * host.clientWidth) / 2,
        gap = Math.min(host.clientWidth * 0.1, 48),
        far = host.clientWidth - el.offsetWidth - 42,
        left = side < 0 || (side === 0 && X + 8 > far),
        at = left ? clamp(X - gap - el.offsetWidth, 4, far + 38) : clamp(X + gap, 4, far);
      el.classList.toggle('toLeft', left);
      el.style.left = at + 'px';
      el.style.setProperty('--lead', Math.max(0, left ? X - at - el.offsetWidth : at - X) + 'px');
      el.style.top = clamp(((1 - v.y) * host.clientHeight) / 2 - 10, 0, host.clientHeight - 21) + 'px';
    });
  }
  // План привязан к прибору и исполнению: пока они те же, детали и их порядок не меняются.
  let kept = null;
  function plan() {
    const p = labs[which]?.info.dismantle?.() || null;
    return (kept = p && kept?.id === p.id ? kept : p);
  }
  // Деталь снята — питания нет: экран пуст, импульсов нет.
  const bare = () => !!inspector.dismantle?.taken.length;
  // Детали для отдельного просмотра: одинаковые имена — один узел, платы первыми.
  const inspector = partInspector({
    canvas,
    scene,
    camera: cam,
    root: () => labs[which].machine,
    redraw: () => (dirty = true),
    mat: (m) => m.userData.orig,
    list: () => MachineKit.partList((labs[which]?.parts || []).map((p) => p.obj).filter((o) => !o.userData.hidden)),
    // Разборку описывают только сцены уровнемеров.
    ...(labs.some((l) => l.info.dismantle) && { dismantle: plan }),
  });
  if (knobs)
    MachineKit.twice(canvas, (e) => {
      const id = knobs.find(e);
      if (!id) return;
      inspector.clear();
      onValve(id);
    });
  // Место точки сцены n (мм) на экране, в пикселях от угла сцены: сюда встают кнопки клемм (hookup.js)
  function at(n, p) {
    if (which !== n || !host.clientWidth) return null;
    const v = labs[n].machine.localToWorld(new T.Vector3(...V(p))).project(cam);
    return [((v.x + 1) * host.clientWidth) / 2, ((1 - v.y) * host.clientHeight) / 2];
  }
  return { update, reset, inspector, at };
}
