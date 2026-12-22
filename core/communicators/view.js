// Общая геометрия, освещение и материалы из MachineKit. Единицы чертежей — мм.
function HartView(canvas, context, host, tools, icon, refresh) {
  const T = THREE,
    { MAT: M, GEO: G, studioEnvironment, clamp, section, setCaps } = MachineKit;
  setCaps('red', 0xc75440);
  const r = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
    rot = { y: [0, 0, 0], x: [0, 0, -Math.PI / 2], z: [Math.PI / 2, 0, 0] };
  const blue = M.paint({ color: 0x186bc3 }),
    rim = M.paint({ color: 0x215698 }),
    green = M.paint({ color: 0x168958 }),
    dark = M.steelDark(),
    metal = M.steel(),
    silver = M.stainless(),
    black = M.rubber(),
    gold = M.brass(),
    white = M.enamel(),
    red = M.paint({ color: 0xf58421 }),
    pcb = M.satin({ color: 0x056152 }),
    grey = M.paint({ color: 0x74828b }),
    pipeMat = M.steel({ roughness: 0.36 });

  const labs = [0, 1].map(() => {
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
    let plate = box(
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
  // Rosemount 3051T, process connection at y = 44 mm
  disc('Трубопровод', pipeMat, [0, 0, 0], 31, 420, 'x', undefined, true, 25);
  for (let n of [-1, 1]) {
    disc('Сварной шов', metal, [n * 101, 0, 0], 32, 6, 'x', undefined, true, 25);
    disc('Хомут', dark, [n * 112, 0, 0], 35, 11, 'x', [0, -7, 0], true, 31);
    disc('Гнездо кабеля', blue, [n * 47, 181, 0], 15, 19, 'x', [n * 17, 0, 0], true, 8);
    disc('Гайка ввода', silver, [n * 59, 181, 0], 14, 10, 'x', [n * 21, 0, 0], false, 0, 6);
    disc('Пробка', dark, [n * 65, 181, 0], 10, 5, 'x', [n * 25, 0, 0], false, 0, 8);
  }
  disc('Бобышка', metal, [0, 36, 0], 19, 21, 'y', undefined, true, 5);
  disc('Штуцер', silver, [0, 56, 0], 13, 22, 'y', [0, 4, 0], false, 4);
  disc('Шестигранник', metal, [0, 73, 0], 22, 19, 'y', [0, 5, 0], true, 4, 6);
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
  disc('Мембрана', gold, [0, 90, 0], 18, 1, 'y', [0, 12, 0]);
  disc('Чувствительный элемент', dark, [0, 100, 0], 14, 16, 'y', [0, 16, 0]);
  disc('Плата', pcb, [0, 111, 0], 18, 3, 'y', [0, 21, 0]);
  disc('Контакты', gold, [0, 125, 0], 6, 27, 'y', [0, 23, 0]);
  disc('Горловина', blue, [0, 131, 0], 26, 25, 'y', [0, 27, 0], true, 11);
  disc('Фиксатор', dark, [0, 121, 0], 24, 3, 'y', [0, 19, 0], true, 18);
  disc('Корпус', blue, [0, 181, 0], 47, 82, 'z', [0, 29, 0], true, 40);
  disc('Плата преобразователя', pcb, [0, 181, 12], 39, 5, 'z', [0, 29, 15]);
  disc('Клеммник', black, [0, 181, -28], 38, 12, 'z', [0, 29, -18]);
  for (let x of [-16, 16]) disc('Клемма', gold, [x, 181, -37], 6, 7, 'z', [0, 29, -20]);
  for (let n of [-1, 1]) {
    let o = [0, 29, n * 47];
    disc('Крышка', blue, [0, 181, 51 * n], 50, 23, 'z', o, true, n > 0 ? 35 : 0);
    disc('Кольцо', rim, [0, 181, 41 * n], 49, 4, 'z', o, true, 41);
    const rib = G.rbox(0.005, 0.007, 0.016, 0.001, 2).translate(0, 0.049, 0);
    for (let j = 0; j < 24; j++)
      add('Рёбра крышки', rib, blue, [0, 181, n * 52], 'y', o, true).rotation.z = (j * Math.PI) / 12;
  }
  disc('Обод стекла', silver, [0, 181, 62], 37, 2, 'z', [0, 29, 47], true, 34);
  disc('Рамка ЖКИ', black, [0, 181, 52], 34.5, 17, 'z', [0, 29, 28], true);
  box('Экран', dark, [0, 181, 60], 56, 33, 2, 0.8, [0, 29, 28], true);
  const lcd = textPlate([0, 181, 61.1], 51, 27, [0, 29, 28], true);
  textPlate([0, 203, 60.9], 32, 6, [0, 29, 28], false)('ROSEMOUNT', '3051');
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
  let o = [92, 20, 42],
    p = [147, 263, 78];
  box('Кронштейн', metal, [103, 263, 20], 98, 74, 23, 3, [52, 20, 0]);
  box('DVC6200', dark, p, 148, 132, 98, 10, o, true);
  box('Крышка DVC', grey, [147, 263, 135], 148, 132, 26, 12, o, true);
  box('Модуль', dark, [127, 263, 151], 100, 96, 24, 10, o, true);
  textPlate([127, 263, 163.1], 84, 36, o, false)('FIELDVUE', 'FISHER   DVC6200');
  disc('Клеммная коробка', dark, [46, 293, 87], 36, 74, 'z', o, true);
  disc('Крышка клемм', grey, [46, 293, 128], 37, 17, 'z', o, true);
  for (let y of [228, 263, 298]) {
    disc('Манометр', silver, [195, y, 154], 17, 15, 'z', o);
    disc('Шкала прибора', white, [195, y, 162], 14, 2, 'z', o);
    box('Стрелка', dark, [195, y, 164], 1.6, 17, 1, 0.3, o).rotation.z = y / 13;
  }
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
  const sets = [
      ['ЖКИ', 0, 181, 52],
      ['Сенсор', 0, 97, 20],
      ['Штуцер', 0, 60, 8],
    ],
    vsets = [
      ['Привод', 0, 522, 90],
      ['Шток', 0, 220, 10],
      ['DVC6200', 146, 265, 154],
      ['Седло', 0, 0, 0],
    ];
  let which = -1,
    dirty = true,
    last = '',
    states = { cut: false, explode: false, xray: false, labels: false },
    labels = [];
  const center = new T.Vector3(),
    orbit = new T.Spherical(),
    fingers = new Map();
  function turn() {
    cam.position.setFromSpherical(orbit).add(center);
    cam.lookAt(center);
    dirty = true;
  }
  function scale(ratio) {
    orbit.radius = clamp(orbit.radius * ratio, 0.2, 5);
    turn();
  }
  function gap() {
    const [a, b] = fingers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.onpointerdown = (e) => {
    swing.stop();
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const pinch = fingers.size === 2 ? gap() : 0;
    fingers.set(e.pointerId, e);
    if (pinch) {
      scale(pinch / Math.max(1, gap()));
      return;
    }
    orbit.theta -= (e.clientX - prev.clientX) * 0.011;
    orbit.phi = clamp(orbit.phi - (e.clientY - prev.clientY) * 0.011, 0.03, Math.PI * 0.64);
    turn();
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => fingers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(e.deltaY * 0.0015));
  };
  const spread = MachineKit.tween(),
    swing = MachineKit.glide();
  const place = ({ x, y, z, az, ph, rad }) => {
    center.set(x, y, z);
    orbit.set(rad, ph, az);
    turn();
  };
  const pose = () => ({ x: center.x, y: center.y, z: center.z, az: orbit.theta, ph: orbit.phi, rad: orbit.radius });
  function camera(smooth = false) {
    if (which < 0) return;
    const before = pose();
    swing.stop();
    let h = which ? 0.857 : 0.322,
      ctr = which ? 0.26 : 0.096;
    if (states.explode) {
      h *= 1.22;
      ctr += which ? 0.057 : 0.015;
    }
    let dist = (h / 2 / Math.tan((13 * Math.PI) / 180)) * Math.max(1, 0.95 / cam.aspect);
    center.set(0, ctr, 0);
    orbit.setFromVector3(new T.Vector3(which ? -0.32 : 0.39, 0.14, 1).normalize().multiplyScalar(dist));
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
    camera();
  }
  new ResizeObserver(() => {
    resize();
    refresh();
  }).observe(host);

  function modes() {
    if (which < 0) return;
    lab = labs[which];
    section(states.cut, which ? 1 : -1);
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
      if (m.material.isMeshBasicMaterial) m.visible = which === 1 || !states.cut;
    }
    for (let el of labels) el.remove();
    labels = states.labels
      ? (which ? vsets : sets).map(([name]) => {
          let x = document.createElement('div');
          x.className = 'call';
          x.textContent = states.cut && name === 'ЖКИ' ? 'Плата' : name;
          host.append(x);
          return x;
        })
      : [];
    for (let b of tools.children) b.classList.toggle('on', !!states[b.id]);
    dirty = true;
    last = '';
  }
  function reset() {
    for (let k in states) states[k] = false;
    modes();
    camera();
  }
  for (let [k, t] of Object.entries({
    cut: 'Разрез',
    explode: 'Разнести детали',
    xray: 'Рентген',
    labels: 'Подписи',
    reset3d: 'Исходный вид',
  })) {
    let b = document.createElement('button');
    b.innerHTML = icon(k === 'reset3d' ? 'reset' : k);
    b.title = t;
    b.ariaLabel = t;
    b.id = k;
    b.onclick = () => {
      if (k === 'reset3d') reset();
      else {
        states[k] = !states[k];
        if (k === 'xray' || k === 'cut') states[k === 'xray' ? 'cut' : 'xray'] = false;
        modes();
        if (k === 'explode') camera(true);
      }
      refresh();
    };
    tools.append(b);
  }
  function update(i, s) {
    if (which !== i) {
      which = i;
      labs.forEach((l, n) => (l.machine.visible = n === i));
      resize();
      modes();
      camera();
    }
    if (!host.clientHeight || !host.clientWidth) return;
    const moved = swing.step(),
      out = spread.step(states.explode);
    if (moved) place(moved);
    if (spread.active) {
      last = '';
      dirty = true;
    }
    let key = i ? s.x.toFixed(5) : s.pv.toFixed(0) + s.u;
    if (last !== key) {
      let d = s.x || 0;
      if (!i) {
        let u = { bar: 1e5, kPa: 1000, MPa: 1e6 }[s.u];
        dirty = lcd((s.pv / u).toFixed(s.u === 'MPa' ? 3 : 2), s.u) || dirty || !last;
      } else {
        dirty = true;
        spring.scale.y = (0.134 - d) / 0.134;
        for (let j = 0; j < arr.count; j++)
          arr.array[3 * j + 1] =
            orig[j * 3 + 1] + d * clamp((0.154 - Math.hypot(orig[j * 3], orig[j * 3 + 2])) / 0.046);
        arr.needsUpdate = true;
        flex.geometry.computeVertexNormals();
      }
      for (let p of lab.parts) {
        p.obj.position.copy(p.base).addScaledVector(p.off, out);
        if (i && (moving.includes(p) || p.obj === spring)) p.obj.position.y += d;
      }
      last = key;
    }
    if (!dirty) return;
    cam.updateMatrixWorld();
    r.render(scene, cam);
    dirty = false;
    labels.forEach((el, j) => {
      let [n, x, y, z] = (which ? vsets : sets)[j],
        v = new T.Vector3(...V([x, y, z])).project(cam);
      el.style.left =
        clamp(
          ((v.x + 1) * host.clientWidth) / 2 + Math.min(host.clientWidth * 0.1, 48),
          4,
          host.clientWidth - el.offsetWidth - 42,
        ) + 'px';
      el.style.top = clamp(((1 - v.y) * host.clientHeight) / 2 - 10, 0, host.clientHeight - 21) + 'px';
    });
  }
  return { update, reset };
}
