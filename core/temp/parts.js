/*
3D преобразователя температуры 644 с термометром 0065. Глобал TempParts, нужны THREE, MachineKit (core/komoto/kit.js, pcb.js)
и TempBodies (core/temp/bodies.js, создаёт tools/bodies/TT644.py).

ДОГОВОР
 TempParts.puck(opts?) — отдельная «таблетка» для любой сцены. Единицы — мм, сцену масштабируйте сами (group.scale.setScalar(0.001)).
   Оси: z от основания к клеммам, y к клеммам 1–6, начало в центре нижней грани. Габарит Ø59 × 31, с винтами 40 мм.
   Возвращает { group, points, at(имя, цель?), dip(high), items, dispose() }:
     points  {1…6, plus, minus, clipPlus, clipMinus} — локальные THREE.Vector3, мм: середина головки винта клеммы;
             clipPlus и clipMinus — выступ пластины у обода, за него держится крючок коммуникатора;
     at(имя) — та же точка в мировых координатах сцены (матрицы обновляются сами);
     dip(true|false) — движок переключателя аварии: H | L;
     items   — список THREE.Mesh, у каждой name и userData.outer (наружная оболочка, прозрачна в «Рентгене»).
   opts: { screws: true — монтажные винты с пружинами, label: {tag, range, model, version} — текст этикетки, make(m) — обёртка материала }
 TempParts.build — builder для HartView: весь прибор с заводской крышкой. В настройке сцены ждёт состояние TempModel и поля
     s.lid (true — крышка снята), s.near (true — кадр на головке).
 TempParts.find(o => условие) — узлы построенной сцены, например o.userData.wire === '2' или o.userData.terminal === 'plus'.
 TempParts.POINTS — те же точки простыми массивами [x, y, z], мм. TempParts.PUCK — где «таблетка» стоит на сцене build, мм.

Форма корпуса J5, крышки и «таблетки» — лист 00813-0100-4728 Rev WH, рис. 9 и 11, 12.5323.000.00 РЭ, рис. Ж.3 и Ж.5 (с. 49–50), и фото прибора.
Надпись и шесть скосов крышки — по рис. Ж.1, Ж.2. Цепочки крышки нет: это отдельная опция G3, в коде прибора её нет, а винт заземления (G1) есть. Условно: плата внутри (в приборе залита
компаундом), длина удлинителя, глубина погружения и труба на сцене укорочены. Логотипов, адреса и серийных номеров нет намеренно.
*/
const TempParts = (() => {
  const T = THREE,
    PI = Math.PI;
  const BLUE = 0x53768f,
    WHITE = 0xc9c7bf;
  const ANG = [145, 125, 105, 75, 55, 35].map((a) => (a * PI) / 180),
    RT = 22.8,
    TOPZ = 30.4;
  const POWER = { plus: [21.2, -8, -14], minus: [17, -15.1, -30] };
  const POINTS = {};
  ANG.forEach((a, i) => (POINTS[i + 1] = [RT * Math.cos(a), RT * Math.sin(a), TOPZ]));
  for (const k in POWER) {
    const [x, y, a] = POWER[k],
      r = (a * PI) / 180;
    POINTS[k] = [x, y, TOPZ];
    POINTS[k === 'plus' ? 'clipPlus' : 'clipMinus'] = [x + 4.6 * Math.cos(r), y + 4.6 * Math.sin(r), 28.4];
  }

  // ---------- Геометрия
  const cache = {};
  function body(key) {
    if (cache[key]) return cache[key].clone();
    const [n, , blob] = TempBodies[key],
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
  /** Слить геометрии в одну: меньше вызовов отрисовки. */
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
  const boxG = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  /** Тело вращения вокруг z: точки [r, z]. */
  const turned = (pts, seg = 40) => new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(Math.max(r, 1e-4), z)), seg).rotateX(PI / 2);
  /** Плавная выпуклая головка винта. */
  const panHead = (r, h, seg = 28) => turned([[0, 0], [r * 0.96, 0], [r, h * 0.12], [r, h * 0.42], [r * 0.93, h * 0.7], [r * 0.74, h * 0.9], [r * 0.4, h], [0, h]], seg);
  /** Полоса по дуге: наклейка на боковой стенке. a — угол, рад; map(u, v) раскладка u, v. */
  function strip(r, a0, a1, z0, z1, uvOf, seg = 36) {
    const pos = [], uv = [], nor = [], idx = [];
    for (let i = 0; i <= seg; i++)
      for (const [j, z] of [[0, z0], [1, z1]]) {
        const a = a0 + ((a1 - a0) * i) / seg;
        pos.push(r * Math.cos(a), r * Math.sin(a), z);
        nor.push(Math.cos(a), Math.sin(a), 0);
        uv.push(...uvOf(i / seg, j));
      }
    for (let i = 0; i < seg; i++) {
      const q = 2 * i;
      if (a1 > a0) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
      else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  // ---------- Надписи: холст → карта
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
      x.font = (o.thin ? '' : 'bold ') + size + 'px ' + (o.font || 'Arial, "Liberation Sans", sans-serif');
      x.textAlign = o.align || 'left';
      x.textBaseline = 'alphabetic';
      x.fillStyle = o.color || '#15181b';
      o.max ? x.fillText(t, px, py, o.max) : x.fillText(t, px, py);
    };
    draw(x, say, w, h);
    return map;
  }
  const round = (x, a, b, w, h, r) => {
    x.beginPath();
    x.roundRect(a, b, w, h, r);
  };
  const silver = (x, w, h, r = 2, from = '#d9dcdd', to = '#c3c8ca') => {
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, from);
    g.addColorStop(0.45, '#e6e8e8');
    g.addColorStop(1, to);
    x.fillStyle = g;
    round(x, 0, 0, w, h, r);
    x.fill();
  };
  // Верх «таблетки»: схема включения датчиков, HART, выпуклые L, H, + и −. Поле 59 × 59 мм, середина — ось.
  function faceMap() {
    return print(59, 59, 18, (x, say) => {
      x.translate(29.5, 29.5);
      x.save();
      x.beginPath();
      x.arc(0, 0, 16.7, PI * 1.03, PI * 1.97);
      x.lineTo(10.6, 9.6);
      x.lineTo(-10.6, 9.6);
      x.closePath();
      x.clip();
      x.fillStyle = '#eef0f4';
      x.fillRect(-20, -20, 40, 40);
      // Мелкая фактура плёнки
      for (let i = 0; i < 900; i++) {
        x.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(150,160,175,.10)';
        x.fillRect(-18 + ((i * 7.13) % 36), -18 + ((i * 3.77) % 30), 0.35, 0.35);
      }
      const ink = '#1b1d21';
      x.lineWidth = 0.18;
      x.strokeStyle = ink;
      for (const s of [-1, 1]) {
        const line = (pts, dash) => {
          x.setLineDash(dash || []);
          x.beginPath();
          pts.forEach(([a, b], i) => (i ? x.lineTo(s * a, b) : x.moveTo(s * a, b)));
          x.stroke();
          x.setLineDash([]);
        };
        // Термометр: прямоугольник со стрелкой, под ним термопара
        line([[2.6, -11.6], [5.3, -10.9], [5, -9.3], [2.3, -10], [2.6, -11.6]]);
        line([[2, -8.8], [5.6, -12.2]]);
        line([[5.6, -12.2], [5.1, -12.1]]);
        line([[5.6, -12.2], [5.5, -11.7]]);
        line([[1.7, -13.4], [1.5, -10.6], [2.4, -10.8]]);
        line([[6.6, -12], [6, -10.2], [5.1, -10.1]]);
        line([[1.5, -10.6], [1.6, -9.2], [3.2, -8.1], [3.9, -8.7], [5.6, -8.6], [6, -10.2]]);
        line([[6, -9.9], [9.2, -8]], [0.7, 0.5]);
        line([[10.2, -8.9], [9.2, -8], [9.8, -7.3]], [0.7, 0.5]);
      }
      const no = { align: 'center', thin: true };
      [['3', -2.1, -13.8], ['4', 2.6, -13.6], ['2', -7.2, -12.2], ['5', 7.6, -11.4], ['1', -11.2, -9], ['6', 11.4, -8.1]].forEach(([t, a, b]) => say(t, a, b, 1.9, no));
      say('3W', -8.6, -9.2, 1.4, no);
      say('+', -1.2, -8.3, 1.6, no);
      say('+', 1.5, -8.3, 1.6, no);
      say('−', -4.6, -7.4, 1.6, no);
      say('−', 5, -7.4, 1.6, no);
      say('HART', 6.4, 4.9, 1.75, { align: 'center', thin: true });
      x.restore();
      // Литые знаки корпуса: светлая и тёмная грани
      const cast = (t, a, b, size) => {
        say(t, a + 0.12, b + 0.12, size, { align: 'center', thin: true, color: 'rgba(255,255,255,.9)' });
        say(t, a, b, size, { align: 'center', thin: true, color: 'rgba(120,120,112,.75)' });
      };
      cast('L', -18.3, 19.9, 2.3);
      cast('H', -6, 19.9, 2.3);
      cast('+', 13, 10, 2.6);
      cast('−', 9, 16.6, 2.6);
      x.save();
      x.rotate(-1.42);
      cast('644', 0.6, -21.3, 2.7);
      x.restore();
    });
  }
  const LABEL = { model: '644 S A · HART 7', version: 'HW 1.0.1   SW 1.1.2', range: '0…300 °C', tag: '10-TT-105' };
  const sideMap = (o) =>
    print(68, 17, 14, (x, say, w, h) => {
      silver(x, w, h, 1.4, '#c9d0d6', '#b9c2c9');
      say('МОДЕЛЬ: ' + o.model, 2, 3.6, 2.4);
      say(o.version, 2, 6.9, 2.3);
      say('S1: Pt100_385_3-WIRE', 41, 6.5, 2.1);
      say('S2: Pt100_385_3-WIRE', 41, 9.4, 2.1);
      say('ПИТАНИЕ: 12–42,4 В ⎓, 23 мА', 2, 12, 2.2, { thin: true });
      say('ШКАЛА: ' + o.range, 41, 12.4, 2.2);
      say('ВЫХОД: 4–20 мА    ПОЗ: ' + o.tag, 2, 15.3, 2.2, { thin: true });
    });

  // ---------- «Таблетка»
  function puckParts({ screws = true, label = {}, make = (m) => m } = {}) {
    const { MAT: M } = MachineKit,
      out = [],
      put = (name, geo, mat, outer = false, tag) => {
        const o = new T.Mesh(geo, mat);
        o.name = name;
        o.userData.outer = outer;
        Object.assign(o.userData, tag);
        out.push(o);
        return o;
      };
    const white = make(M.plastic({ color: WHITE, roughness: 0.62 })),
      blue = make(M.plastic({ color: 0x59798d, roughness: 0.6 })),
      nickel = make(M.stainless({ color: [0.78, 0.76, 0.7], roughness: 0.42, metalness: 0.72 })),
      zinc = make(M.steel({ color: [0.78, 0.78, 0.78], roughness: 0.3, metalness: 0.85 })),
      black = make(M.plastic({ color: 0x14171a })),
      dark = make(M.plastic({ color: 0x2a2620, roughness: 0.7 })),
      gold = make(M.brass()),
      ivory = make(M.plastic({ color: 0xe8e0cc })),
      film = (map, o) => make(new T.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }));
    put('Преобразователь', body('top'), white, true);
    put('Преобразователь', body('base'), blue, true);
    // Печать лежит чуть выше утопленного поля, буквы корпуса — на его верхней грани
    const face = faceMap();
    // Наклейка обходит буртики гнёзд: контур строится по точкам
    {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * PI;
        pts.push([17.1 * Math.cos(a), 17.1 * Math.sin(a)]);
      }
      const ok = pts.filter(([a, b]) => Math.hypot(Math.abs(a) - 16.8, b) > 8.35),
        arc = (sg) => {
          const r = [];
          for (let i = 0; i <= 16; i++) {
            const a = 1.47 + (i / 16) * 2.2;
            r.push([sg * (16.8 + 8.35 * Math.cos(a)), 8.35 * Math.sin(a)]);
          }
          return r.filter(([p, q]) => Math.abs(p) < 17.2 && Math.hypot(p, q) < 17.2 && q > -9.8 && !(Math.abs(p) > 10.9 && q < 0.4));
        };
      const s = new T.Shape([...ok, ...arc(-1), [-10.9, -5.9], [-10.9, -9.9], [10.9, -9.9], [10.9, -5.9], ...arc(1).reverse()].map(([a, b]) => new T.Vector2(a, b))),
        hole = new T.Path();
      hole.absarc(0, 0, 4.75, 0, 2 * PI, true);
      s.holes.push(hole);
      const q = new T.ShapeGeometry(s, 40),
        p = q.attributes.position,
        uv = q.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        p.setZ(i, 29.05);
        uv.setXY(i, p.getX(i) / 59 + 0.5, p.getY(i) / 59 + 0.5);
      }
      put('Наклейка со схемой', q, film(face, { transparent: false }), true);
    }
    const quad = (cx, cy, w, h, z) => {
      const g = new T.PlaneGeometry(w, h).translate(cx, cy, z),
        p = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, p.getX(i) / 59 + 0.5, p.getY(i) / 59 + 0.5);
      return g;
    };
    put('Преобразователь', merge([quad(-18.4, -18.9, 3, 3.4, 31.03), quad(-6, -18.9, 1.9, 3.4, 29.43), quad(12.6, -9, 3.2, 2.6, 31.03), quad(9, -15.6, 2.8, 2.4, 31.03), quad(-21.6, 4.2, 4.6, 8, 31.03)]), film(face), true);
    // Клеммы: никелированная рамка, зажимная пластина и винт с крестовым шлицем. Одинаковая заготовка
    const clamp = merge([boxG(7.6, 5.6, 0.7, 0.4, 0, 24.4), boxG(7.4, 0.7, 3, 0.4, 2.7, 25.6), boxG(7.4, 0.7, 3, 0.4, -2.7, 25.6), boxG(5.8, 5.4, 0.8, -0.1, 0, 27.5), turned([[0, 24.2], [1.6, 24.2], [1.6, 27.6], [0, 27.6]], 16), turned([[0, 27.9], [2.9, 27.9], [2.9, 28.4], [0, 28.4]], 28)]),
      head = panHead(2.75, 2).translate(0, 0, 28.4),
      slot = merge([boxG(3.4, 0.7, 0.12, 0, 0, 30.36), boxG(0.7, 3.4, 0.12, 0, 0, 30.36)]);
    const terminal = (key, x, y, a) => {
      const place = (g, extra = 0) => g.clone().rotateZ(a + extra).translate(x, y, 0),
        name = /^\d$/.test(key) ? 'Клеммы датчиков' : 'Клеммы питания';
      put(name, merge([place(clamp), place(head)]), nickel, false, { terminal: key });
      put(name, place(slot, 0.35 + x), dark, false, { terminal: key });
    };
    ANG.forEach((a, i) => terminal(String(i + 1), RT * Math.cos(a), RT * Math.sin(a), a));
    for (const k in POWER) terminal(k, POWER[k][0], POWER[k][1], (POWER[k][2] * PI) / 180);
    // Разъём индикатора 2 × 5, переключатель аварии, индикаторное отверстие
    const pins = [];
    for (let i = 0; i < 5; i++) for (const j of [-1, 1]) pins.push(boxG(0.55, 0.55, 5.4, -20 + (i - 2) * 2.2, -8.2 + j * 1.1, 26.6));
    put('Разъём индикатора', boxG(11, 4.6, 2, -20, -8.2, 24.1), black);
    put('Разъём индикатора', merge(pins), gold);
    put('Переключатель аварийного режима', boxG(7.6, 4.4, 1.5, -12, -18.5, 29.2), black);
    put('Переключатель аварийного режима', boxG(3.6, 1.7, 0.1, -12, -18.5, 29.97), dark);
    const dipText = print(7.6, 4.4, 40, (x, say) => {
      x.save();
      x.translate(1.5, 2.2);
      x.rotate(PI / 2);
      say('ON', 0, 0.4, 1.1, { align: 'center', thin: true, color: '#c9ccd0' });
      x.restore();
      say('1', 6.5, 2.6, 1.1, { align: 'center', thin: true, color: '#c9ccd0' });
    });
    put('Переключатель аварийного режима', new T.PlaneGeometry(7.6, 4.4).translate(-12, -18.5, 30.02), film(dipText));
    const knob = put('Переключатель аварийного режима', boxG(1.5, 1.6, 1.1, 0, -18.5, 30.3), ivory);
    const dip = (high) => (knob.position.x = -12 + (high ? 0.95 : -0.95));
    dip(true);
    // Этикетка на боковой стенке, со стороны клемм датчиков
    put('Этикетка', strip(29.62, PI / 2 + 1.16, PI / 2 - 1.16, 5.5, 22.5, (u, v) => [1 - u, v], 60), film(sideMap({ ...LABEL, ...label }), { metalness: 0.35, roughness: 0.4 }), true);
    // Невыпадающие винты с пружинами
    if (screws) {
      class Coil extends T.Curve {
        getPoint(t, p = new T.Vector3()) {
          const a = t * PI * 2 * 5;
          return p.set(3.35 * Math.cos(a), 3.35 * Math.sin(a), 19 + t * 16.6);
        }
      }
      const coil = new T.TubeGeometry(new Coil(), 150, 0.36, 8, false),
        bolt = merge([turned([[0, -7], [1.6, -7], [1.95, -6.4], [1.95, 35.4], [0, 35.4]], 20), panHead(3.9, 3.3).translate(0, 0, 36.2), turned([[0, 35.4], [3.9, 35.4], [3.9, 36.2], [0, 36.2]], 28)]),
        cross = merge([boxG(4.6, 0.95, 0.12, 0, 0, 39.46), boxG(0.95, 4.6, 0.12, 0, 0, 39.46)]);
      for (const x of [-16.5, 16.5]) {
        const b = put('Винт преобразователя', bolt.clone().translate(x, 0, 0), zinc),
          k = new T.Mesh(cross.clone().rotateZ(x > 0 ? 0.5 : -0.2).translate(x, 0, 0), dark);
        k.name = b.name;
        b.add(k);
        put('Пружина винта', coil.clone().translate(x, 0, 0), zinc);
      }
    }
    return { items: out, dip };
  }
  function puck(opts = {}) {
    const { items, dip } = puckParts({
        ...opts,
        make: (m) => {
          m.clippingPlanes = null;
          return opts.make ? opts.make(m) : m;
        },
      }),
      group = new T.Group(),
      points = Object.fromEntries(Object.entries(POINTS).map(([k, p]) => [k, new T.Vector3(...p)]));
    group.name = 'Преобразователь температуры';
    group.add(...items);
    return {
      group, points, items, dip,
      at(name, to = new T.Vector3()) {
        group.updateWorldMatrix(true, false);
        return to.copy(points[name]).applyMatrix4(group.matrixWorld);
      },
      dispose() {
        group.traverse((o) => {
          o.geometry?.dispose();
          o.material?.map?.dispose();
          o.material?.dispose();
        });
      },
    };
  }

  // ---------- Весь прибор
  // Ось датчика проходит через x = SX: по ней идёт разрез, видны оба ввода, датчик, гильза и труба
  const SX = -11,
    OX = SX + 22,
    HY = 140,
    HZ = -16.4,
    PUCK = [OX, HY, HZ + 26],
    LID = [OX, HY, HZ + 63],
    PIPE = -95;
  const SIDE = [[0xb3262b, 0xc9333a, 0xf0efe9], [0xe8c22e, 0x1d1f22, 0x2b2d31]]; // клеммы 1–6 по рис. И.2 РЭ, цвета МЭК 60751: датчик 1 красный, красный, белый; датчик 2 жёлтый, чёрный, чёрный

  function build(c) {
    const { M, mm, add, whole, ownCut, cam, canvas, group, parts } = c,
      still = matchMedia('(prefers-reduced-motion:reduce)');
    const cut = ownCut([new T.Plane(new T.Vector3(1, 0, 0), 1e5)]),
      own = (m) => cut.wrap(m),
      fixed = whole;
    const metre = (g) => g.scale(0.001, 0.001, 0.001),
      put = (name, g, m, p, off = [0, 0, 0], shell = false) => add(name, metre(g), m, p, 'y', off, shell);
    const blue = own(M.paint({ color: BLUE, roughness: 0.38 })),
      raw = own(M.aluminium({ color: [0.62, 0.64, 0.65], roughness: 0.42 })),
      seal = own(M.rubber({ color: [0.42, 0.07, 0.03], roughness: 0.6 })),
      steel = own(M.stainless({ roughness: 0.4, metalness: 0.7 })),
      steelT = own(M.steel({ color: [0.64, 0.63, 0.6], roughness: 0.36, metalness: 0.8 })),
      nickel = own(M.stainless({ color: [0.72, 0.68, 0.62], roughness: 0.3, metalness: 0.72 })),
      pipeM = own(M.steel({ color: [0.56, 0.58, 0.6], roughness: 0.46, metalness: 0.75 })),
      flangeM = own(M.stainless({ color: [0.66, 0.68, 0.7], roughness: 0.42, metalness: 0.7 })),
      studM = own(M.stainless({ roughness: 0.36, metalness: 0.75 })),
      black = fixed(M.rubber()),
      insert = own(M.rubber()),
      mgo = own(M.ceramic({ color: [0.86, 0.85, 0.8] })),
      plain = fixed(M.stainless({ roughness: 0.36, metalness: 0.75 })),
      brass = fixed(M.brass());
    const film = (map, o) => new T.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.25, transparent: true, clippingPlanes: cut.planes, clipIntersection: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o });
    const HEAD = [OX, HY, HZ],
      oLid = [0, 0, 105],
      oPuck = [0, 0, 46],
      oGland = [46, 0, 0],
      oNut = [84, 0, 0];

    // Корпус J5 с наклейками и табличкой
    put('Соединительная головка', body('housing'), blue, HEAD, undefined, true);
    const deg = PI / 180,
      R = 39.2,
      tag = (name, a0, a1, z0, z1, uv, map, o) => put(name, strip(R, a0 * deg, a1 * deg, z0, z1, uv), film(map, o), HEAD, undefined, true);
    // Текст читается, когда корпус держат крышкой вниз: верх строки — к основанию
    const left = (u, v) => [u, 1 - v];
    tag('Наклейка датчика', 197, 129, 10.4, 27.4, left, print(46, 17, 14, (x, say, w, h) => {
      silver(x, w, h, 1.4);
      say('ТЕРМОПРЕОБРАЗОВАТЕЛЬ СОПРОТИВЛЕНИЯ', 1.6, 3, 1.75, { max: 42 });
      say('МОДЕЛЬ: 0065 N … 0150 N 0400', 1.6, 6.2, 2.05);
      say('СЕНСОР: 2 × Pt100, 3 провода', 1.6, 9.2, 2.05);
      say('ДИАПАЗОН: −196…300 °C', 1.6, 12.2, 2.05);
      say('ПОЗ: 10-TE-105', 1.6, 15.2, 2.05);
    }));
    tag('Наклейка преобразователя', 201, 128, 28.6, 56.2, left, print(50, 29, 14, (x, say, w, h) => {
      silver(x, w, h, 1.6);
      say('ПРЕОБРАЗОВАТЕЛЬ ТЕМПЕРАТУРЫ', 1.8, 3.8, 2.5, { max: 46 });
      say('МОДЕЛЬ: 644 S A I M XA J5 …', 1.8, 7.4, 2.3);
      say('HW 1.0.1     SW 1.1.2', 1.8, 11, 2.3);
      say('СЕНСОР 1: Pt100_385_3-WIRE', 1.8, 14.4, 2.3);
      say('СЕНСОР 2: Pt100_385_3-WIRE', 1.8, 17.6, 2.3);
      say('ДИАПАЗОН: 0…300 °C', 1.8, 20.8, 2.3);
      say('ПОЗ: 10-TT-105', 1.8, 24.2, 2.3);
      x.fillStyle = '#c6c6bb';
      round(x, 29, 19.4, 20.4, 9, 1.4);
      x.fill();
      say('IP66   HART', 31.6, 23.2, 2.4);
      say('4–20 мА', 37, 26.8, 2.4);
    }));
    tag('Наклейка подбора', 52, 24, 11, 56.2, (u, v) => [1 - v, 1 - u], print(47, 19, 14, (x, say, w, h) => {
      silver(x, w, h, 1.4, '#ccd2da', '#bcc5d0');
      say('СОГЛАСОВАННЫЕ ДАТЧИКИ', 2, 5, 3, { max: 43 });
      say('Преобразователь: 10-TT-105', 2, 9.4, 2.3);
      say('Датчик 1: 10-TE-105', 2, 12.8, 2.3);
      say('Датчик 2: 10-TE-105', 2, 16.2, 2.3);
    }));
    {
      const plate = own(M.steel({ color: [0.68, 0.68, 0.66], roughness: 0.32, finish: 'brushed' })),
        at = [OX, HY + 40.6, HZ + 32.5],
        slab = new T.Shape();
      slab.moveTo(-21.5, -26);
      for (const [a, b] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) slab.lineTo(a * 21.5 - a * 1.4 * (a === b ? 1 : 1), b * 26);
      put('Табличка Ex', boxG(43, 0.8, 52, 0, 0.4, 0), plate, at, undefined, true);
      const map = print(43, 52, 14, (x, say) => {
        x.clearRect(0, 0, 43, 52);
        const mid = { align: 'center' };
        say('ТЕМПЕРАТУРНАЯ СБОРКА', 21.5, 6.5, 2.9, { ...mid, max: 39 });
        x.strokeStyle = '#17191b';
        x.lineWidth = 0.5;
        x.strokeRect(9, 12, 9, 13);
        say('Ex', 13.5, 21.4, 7, { ...mid, max: 7.4 });
        say('0Ex ia IIC T6…T4 Ga X', 21.5, 31, 2.5, mid);
        say('Tamb см. сертификат', 21.5, 34, 2.1, { ...mid, thin: true });
        const col = (px, t, rows) => {
          say(t, px, 38, 2.1, mid);
          x.fillRect(px - 5, 38.5, 10, 0.18);
          rows.forEach((q, i) => say(q, px, 41 + i * 2.5, 2, { ...mid, thin: true }));
        };
        col(12, 'Питание', ['Ui = 30 В', 'Ci = 3,3 нФ', 'Li = 0 мГн']);
        col(31, 'Сенсор', ['Uo = 13,6 В', 'Io = 80 мА', 'Po = 80 мВт']);
      });
      // Лицо таблички смотрит вверх (+y), верх строки — к основанию (−z)
      put('Табличка Ex', new T.PlaneGeometry(43, 52).rotateX(-PI / 2).translate(0, 0.84, 0), film(map, { metalness: 0.6 }), at, undefined, true);
      for (const x of [-19.5, 19.5]) put('Заклёпка таблички', panHead(3, 1.8).rotateX(-PI / 2).translate(x, 0.8, x < 0 ? 0 : 3), plain, at);
      // Пломба завода: квадратный лепесток под заклёпкой с закруткой
      put('Пломба', merge([boxG(8, 0.5, 7, -19, 1.1, 0.4).rotateY(0.18), boxG(0.7, 4, 5, -23.4, 2.2, 0.8).rotateY(0.1)]), plain, at);
    }
    // Винты заземления: снизу у ввода датчика и справа у кабельного ввода
    for (const [x, y, z] of [[-22.5, -43, 55], [43, -22.5, 46]]) {
      put('Винт заземления', merge([turned([[0, -9], [1.9, -9], [1.9, 0], [4.2, 0], [4.2, 0.9], [0, 0.9]], 24), panHead(3.4, 2.4).translate(0, 0, 0.9)]), plain, [OX + x, HY + y, HZ + z]);
      put('Винт заземления', boxG(4.6, 0.8, 0.12, 0, 0, 3.26), black, [OX + x, HY + y, HZ + z]);
    }
    // Табличка-подпорка внутри: винт земли на дне полости
    put('Винт земли внутри', merge([turned([[0, 0], [4, 0], [4, 1], [0, 1]], 20), panHead(3, 2.2).translate(0, 0, 1)]), brass, [OX + 8, HY + 22, HZ + 5]);

    // Заводская крышка: глухая, на резьбе, с кольцом. По умолчанию закрыта
    const lid = ['lid', 'letters', 'ring', 'face'].map((k) => {
      if (k === 'lid') return put('Крышка головки', body('lid'), blue, LID, oLid, true);
      if (k === 'letters') return put('Крышка головки', body('letters'), blue, LID, oLid, true);
      // Резьба юбки и дно изнутри без краски: тонкая облицовка поверх синего тела
      if (k === 'face') {
        const rows = [[34.25, -3.3]];
        for (let i = 0; i < 6; i++) rows.push([33, -3.4 - i * 2], [34.5, -4.24 - i * 2], [34.5, -4.56 - i * 2]);
        rows.push([33, -15.4], [32.45, -16.1], [30.75, -16.1], [30.7, 1.5], [26.95, 5.32], [0, 5.32]);
        const g = turned(rows, 96);
        return put('Крышка головки', g, raw, LID, oLid, true);
      }
      // Торцы на плоскости сечения: в разрезе кольцо сплошное, а не трубка
      const end = (y) => new T.CylinderGeometry(1.42, 1.42, 0.1, 20).rotateZ(PI / 2).scale(1, 1.3, 1).translate(SX - OX + 0.08, y, -1.65).toNonIndexed();
      const y = Math.sqrt(34 ** 2 - (SX - OX) ** 2);
      return put('Уплотнение крышки', merge([new T.TorusGeometry(34, 1.45, 14, 96).translate(0, 0, -1.65).toNonIndexed(), end(y), end(-y)]), seal, LID, oLid);
    });
    raw.side = T.DoubleSide;

    // «Таблетка»: целая и в разрезе
    const { items, dip } = puckParts({ make: (m) => ((m.clippingPlanes = null), m) });
    for (const o of items) {
      const u = o.userData,
        n = add(o.name, metre(o.geometry), o.material, PUCK, 'y', /Винт|Пружина/.test(o.name) ? [0, 0, 74] : oPuck, u.outer);
      Object.assign(n.userData, u);
      n.userData.puck = true;
      for (const k of [...o.children]) {
        const q = new T.Mesh(metre(k.geometry), k.material);
        q.name = k.name;
        n.add(q);
      }
      if (o.name === 'Переключатель аварийного режима') n.userData.dip = true;
      o.userData.twin = n;
    }
    const knob = items.filter((o) => o.name === 'Переключатель аварийного режима').at(-1).userData.twin,
      knobRow = parts().find((p) => p.obj === knob);
    knobRow.base.x = mm(PUCK[0]);
    // Плата внутри: в приборе залита компаундом, состав условный
    const pcb = MachineKit.board({ r: 26, seed: 64, px: 20, traces: 90, name: 'Плата преобразователя', holes: [[0, 0, 5], [-16.5, 0, 4.8], [16.5, 0, 4.8]] });
    pcb.qfp(0, 13, { size: 9, n: 11, label: ['MCU', 'HART 7'] })
      .soic(-14, 13, { n: 8, label: ['АЦП', '24 бит'] })
      .soic(14, 13, { n: 8, label: ['МУЛЬТ', '1–6'] })
      .soic(-8, -13, { n: 8, label: ['ЦАП', '4–20'] })
      .soic(7, -14, { n: 8, label: ['МОДЕМ', 'HART'] })
      .fill(22);
    c.mount(pcb.build(), [PUCK[0], PUCK[1], PUCK[2] + 8], oPuck);

    // Кабельный ввод: никелированный сальник M20 × 1,5 с кабелем
    const along = (g) => g.rotateY(PI / 2), // z → x
      EX = OX + 57,
      EY = HY - 22;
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
      return new T.ExtrudeGeometry(s, { depth: z2 - z1 - 1.2, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, z1 + 0.6);
    };
    put('Кабельный ввод', along(turned([[6.4, -14], ...groove(10, -14, 6, 1.5, 0.9), [9.6, 6.2], [9.6, 10], [6.4, 10], [6.4, -14]], 48)), nickel, [EX, EY, 0], oGland, true);
    put('Кабельный ввод', along(hexG(24, 9, 29, 6.4)), nickel, [EX, EY, 0], oGland, true);
    put('Гайка ввода', along(turned([[6, 29], [13.2, 29], [13.8, 30], [13.8, 31.4], [6, 31.4]], 48)), nickel, [EX, EY, 0], oNut, true);
    put('Гайка ввода', along(hexG(27, 31.4, 43, 6)), nickel, [EX, EY, 0], oNut, true);
    put('Гайка ввода', along(turned([[5.4, 43], [11, 43], [9.4, 47], [5.4, 47]], 48)), nickel, [EX, EY, 0], oNut, true);
    put('Уплотнение ввода', along(turned([[4.8, 18], [6.4, 18], [6.4, 40], [4.8, 40], [4.8, 18]], 32)), insert, [EX, EY, 0], oNut);
    const curve = (name, mat, pts, r, off, seg = 60, side = 10) => put(name, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, 'centripetal'), seg, r, side, false), mat, [0, 0, 0], off);
    curve('Кабель', black, [[EX - 8, EY, 0], [EX + 30, EY, 0], [EX + 58, EY - 1, 0], [EX + 74, EY - 10, -6], [EX + 78, EY - 40, -26], [EX + 70, EY - 90, -48], [EX + 62, EY - 150, -58]], 4.75, [100, 0, 0], 70, 16);

    // Жилы питания: от кабеля вокруг среза «таблетки» к «+» и «−»
    const at = (k) => POINTS[k].map((v, i) => v + PUCK[i]),
      near = (x, y, z) => [OX + x, HY + y, HZ + z],
      flat = (hex) => fixed(M.plastic({ color: hex, roughness: 0.45 }));
    const redM = flat(0xc62f2a),
      blueM = flat(0x2a3f86);
    const pw = (k, dy, m) => {
      const e = at(k),
        a = (POWER[k][2] * PI) / 180,
        rim = [e[0] + 9.6 * Math.cos(a), e[1] + 9.6 * Math.sin(a), e[2] - 3.1];
      return curve('Жилы питания', m, [[EX - 9, EY + dy, dy], near(34, -22 + dy, 16 + dy), k === 'plus' ? near(27, -17, 24) : near(20, -25.5, 23), k === 'plus' ? near(28, -14.6, 44) : near(23, -23.2, 42), rim, [e[0] + 1.5 * Math.cos(a), e[1] + 1.5 * Math.sin(a), e[2] - 3.3]], 1.05, oPuck, 60, 8);
    };
    const power = [pw('plus', 1.4, redM), pw('minus', -1.4, blueM)],
      slack = [1.4, -1.4].map((dy, i) => curve('Жилы питания', i ? blueM : redM, [[EX - 9, EY + dy, dy], near(34, -22 + dy, 16 + dy), near(28 - i * 3, -21 - i * 3, 26), near(30 - i * 3, -20 - i * 3, 50), near(33 - i * 2, -25 - i * 4, 78)], 1.05, oPuck, 50, 8));
    for (const o of slack) o.visible = !(o.userData.hidden = true);

    // Датчик 0065: штуцер в нижнем вводе, удлинитель со сгоном, шестигранник гильзы
    const down = (g) => g.rotateX(PI / 2), // z → −y
      NY = HY - 57,
      oSens = [0, -34, 0],
      oWell = [0, -78, 0],
      oPipe = [0, -104, 0];
    const lathe = (name, m, pts, off, shell = true, seg = 56) => put(name, down(turned(pts, seg)), m, [SX, NY, 0], off, shell);
    // z вниз от торца ввода
    lathe('Первичный преобразователь 0065', steelT, [[3.2, -13], ...groove(10.2, -13, 5, 1.8, 1), [9, 5.4], [9, 7], [3.2, 7], [3.2, -13]], oSens);
    put('Первичный преобразователь 0065', down(hexG(24, 7, 19, 3.2)), steel, [SX, NY, 0], oSens, true);
    lathe('Удлинитель', steel, [[3.8, 19], [9.6, 19], [9.6, 20], [10.6, 20.6], [10.6, 40], [3.8, 40], [3.8, 19]], oSens);
    // Сгон: корпус и накидная гайка
    put('Гайка удлинителя', down(hexG(34, 40, 56, 10.8)), steel, [SX, NY, 0], oSens, true);
    lathe('Удлинитель', steel, [[3.8, 40], [10.7, 40], [10.7, 53], [13.6, 53], [13.6, 60], [10.6, 61.5], [10.6, 80], ...groove(10.6, 80, 96, 1.8, 0.9).slice(1), [3.8, 96], [3.8, 40]], oSens);
    const well = [[10, 84], [16, 84], [16, 85], [13.4, 109], ...groove(13.4, 109, 129, 2, 1.1).slice(1), [12.2, 129.4], [9, 196], [8, 199], [0, 199], [0, 194], [3.7, 194], [3.7, 100], [10, 97], [10, 84]];
    put('Защитная гильза', down(hexG(36, 86, 108, 10.6)), steel, [SX, NY, 0], oWell, true);
    lathe('Защитная гильза', steel, well, oWell);
    // Технологический трубопровод DN80: стальная труба на фланцах, в стенке со стороны зрителя вырез — видны среда и гильза в ней.
    const pipe = (name, g, m, shell = true) => put(name, g.rotateY(PI / 2), m, [SX, PIPE, 0], oPipe, shell),
      sharp = (pts, seg = 96, a = 0, w = 2 * PI) => new T.LatheGeometry(pts.flatMap(([r, z]) => [0, 1].map(() => new T.Vector2(Math.max(r, 1e-4), z))), seg, a, w).rotateX(PI / 2),
      ring = (r, R1, z0, z1) => [[r, z0], [R1, z0], [R1, z1], [r, z1], [r, z0]],
      PR = 44, BORE = 37.5, END = 98, WIN = [-38, 38], GAPE = 0.78, SIDEWAYS = 1.5 * PI, COLD = 0x2f8fe0;
    lathe('Бобышка', pipeM, [[13.5, 112], [21, 112], [23, 114], [25, 138], [13.5, 138], [13.5, 112]], oPipe);
    pipe('Трубопровод', sharp(ring(BORE, PR, -END, WIN[0])), pipeM);
    pipe('Трубопровод', sharp(ring(BORE, PR, WIN[1], END)), pipeM);
    // Середина трубы с вырезом: стенка по дуге и две кромки
    const edge = (a, out) => {
      const r = new T.Vector3(Math.sin(a), -Math.cos(a), 0),
        n = new T.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(out),
        up = new T.Vector3().crossVectors(n, r);
      return new T.PlaneGeometry(PR - BORE, WIN[1] - WIN[0]).applyMatrix4(new T.Matrix4().makeBasis(r, up, n).setPosition(r.multiplyScalar((PR + BORE) / 2).setZ((WIN[0] + WIN[1]) / 2)));
    };
    pipe('Трубопровод', merge([sharp(ring(BORE, PR, WIN[0], WIN[1]), 80, SIDEWAYS + GAPE, 2 * PI - 2 * GAPE), edge(SIDEWAYS + GAPE, -1), edge(SIDEWAYS - GAPE, 1)]), pipeM);
    for (const k of [-1, 1]) {
      const at = (g) => (k < 0 ? g.rotateY(PI) : g);
      // Сварной шов, воротниковый фланец, прокладка, ответный фланец
      pipe('Трубопровод', at(turned([[43.6, 44], [45.4, 45], [45.7, 46], [45.4, 47], [43.6, 48], [43.6, 44]], 72)), pipeM);
      pipe('Фланцы трубопровода', at(sharp([[PR, 48], [46, 48], [51, 56], [74, 56], [74, 69], [PR, 69], [PR, 48]])), flangeM);
      pipe('Прокладка', at(sharp(ring(PR, 54, 69, 71))), insert);
      pipe('Фланцы трубопровода', at(sharp([[PR, 71], [74, 71], [74, 84], [51, 84], [46, 92], [PR, 92], [PR, 71]])), flangeM);
      pipe('Шпильки фланцев', at(merge(Array.from({ length: 8 }, (_, n) => {
        const a = PI / 8 + (n * PI) / 4,
          one = merge([hexG(12, 49.5, 56), hexG(12, 84, 90.5), turned([[0, 47], [3.1, 47], [3.7, 47.6], [3.7, 92.4], [3.1, 93], [0, 93]], 18)]);
        return one.translate(62.5 * Math.cos(a), 62.5 * Math.sin(a), 0);
      }))), studM, false);
    }
    const flowM = own(M.plastic({ color: COLD, roughness: 0.12, transparent: true, opacity: 0.62, cap: COLD })),
      cool = new T.Color(COLD),
      hot = new T.Color(0xd08a2e);
    flowM.depthWrite = false;
    pipe('Среда', sharp([[0, 0.6 - END], [BORE - 0.1, 0.6 - END], [BORE - 0.1, END - 0.6], [0, END - 0.6]], 72), flowM, false);
    // Чувствительный элемент: оболочка Ø6 с минеральной изоляцией, два Pt100 и шесть жил
    lathe('Измерительная вставка', steelT, [[2.5, -12.5], [3, -12.5], [3, 192], [2.2, 193.6], [0, 193.6], [0, 192.8], [2.5, 192.8], [2.5, -12.5]], oSens);
    lathe('Изоляция датчика', mgo, [[0, -11.8], [2.48, -11.8], [2.48, 192.6], [0, 192.6]], oSens, true, 28);
    lathe('Уплотнение датчика', insert, [[0, -14.5], [3.1, -14.5], [3.1, -12.4], [0, -12.4]], oSens, false, 28);
    const ceramic = fixed(M.ceramic());
    for (const d of [-1, 1])
      put('Чувствительные элементы', down(merge([turned([[0, 171], [0.95, 171], [0.95, 191], [0, 191]], 18)])), ceramic, [SX - 0.9, NY, d * 1.15], oSens);
    const wires = {},
      coat = SIDE.flat().map(flat);
    for (let i = 0; i < 6; i++) {
      const k = String(i + 1),
        e = at(k),
        a = ANG[i],
        el = i < 3 ? -1 : 1,
        dz = el * 1.15 + ((i % 3) - 1) * 0.62,
        up = (y) => [SX - 1, y, dz];
      // Вдоль оболочки до головки
      const inner = curve('Жилы датчика', coat[i], [up(NY - 171), up(NY - 60), up(NY + 12)], 0.27, oSens, 4, 6);
      inner.userData.wire = k;
      // Из ввода под «таблетку», через её центральный канал — к клемме
      const q = i / 6 * 2 * PI,
        t = (z, r) => [PUCK[0] + r * Math.cos(q), PUCK[1] + r * Math.sin(q), PUCK[2] + z];
      const path = (gap) => [[SX - 1, NY + 12, dz], [SX - 0.5, NY + 24, dz * 1.8], [SX + 5, HY - 16, -3 + dz], [OX - 4 + Math.cos(q), HY - 4 + Math.sin(q), -1], t(-1, 1.6), t(12, 1.55), t(30, 1.75), [PUCK[0] + 7.5 * Math.cos(a), PUCK[1] + 7.5 * Math.sin(a), PUCK[2] + 34.5 + (i % 2)], [PUCK[0] + 14 * Math.cos(a), PUCK[1] + 14 * Math.sin(a), PUCK[2] + 32.6 + gap], [e[0] - (4.2 + gap) * Math.cos(a), e[1] - (4.2 + gap) * Math.sin(a), e[2] - 1.2 + gap], [e[0] - (0.8 + gap) * Math.cos(a), e[1] - (0.8 + gap) * Math.sin(a), e[2] - 3.1 + gap]];
      // На месте, вышла из-под винта, вытянута из клемм пучком
      const pull = [...path(0).slice(0, 7), t(44, 2.6), t(62, 5.5)];
      wires[k] = [path(0), path(4.4), pull].map((pts, n) => {
        const w = curve('Жилы датчика', coat[i], pts, 0.85, oPuck, 90, 8);
        w.userData.wire = k;
        w.userData.loose = !!n;
        w.visible = !n;
        return w;
      });
    }
    // Влага на дне полости
    const drops = [];
    for (let i = 0; i < 26; i++) {
      const r = 6 + ((i * 7.7) % 24),
        a = i * 2.39;
      drops.push(new T.SphereGeometry(0.7 + ((i * 1.31) % 1.2), 12, 8).scale(1, 1, 0.55).translate(r * Math.cos(a), r * Math.sin(a), i % 3 ? 5.3 : 0));
    }
    const wet = put('Влага', merge(drops), fixed(M.plastic({ color: 0x9fd2ee, roughness: 0.08, transparent: true, opacity: 0.75 })), [OX, HY, HZ], undefined);
    const wetTop = put('Влага', merge(ANG.slice(0, 3).map((a, i) => new T.SphereGeometry(1.7 - i * 0.2, 14, 10).scale(1.5, 1, 0.6).translate((RT - 4) * Math.cos(a) + i, (RT - 4) * Math.sin(a) + 1, 29.6))), wet.material, PUCK, oPuck);
    wet.visible = wetTop.visible = false;

    // ---------- Крышка на резьбе: u от 0 (закрыта) до 1 (снята, видна изнутри)
    const rows = lid.map((o) => parts().find((p) => p.obj === o)),
      from = new T.Vector3(...LID),
      REST = new T.Vector3(OX + 62, HY - 84, 34),
      z = new T.Vector3(0, 0, 1),
      face = new T.Quaternion().setFromEuler(new T.Euler(0.5, PI - 0.42, 0)),
      q0 = new T.Quaternion(),
      TURNS = 5;
    let u = 0,
      stamp = 0;
    function pose(v) {
      u = v;
      const a = Math.min(1, v / 0.55),
        b = Math.max(0, (v - 0.55) / 0.45),
        e = b * b * (3 - 2 * b),
        p = from.clone();
      p.z += 16.5 * a + 60 * Math.sin(Math.min(1, b * 1.6) * PI / 2) * (1 - e);
      p.lerp(REST, e);
      q0.setFromAxisAngle(z, 2 * PI * TURNS * a);
      const q = q0.clone().slerp(face, e);
      for (const r of rows) {
        r.base.copy(p).multiplyScalar(0.001);
        r.obj.quaternion.copy(q);
      }
    }
    // Разборка: жилы отсоединены от клемм
    const free = { sense: false, power: false };
    function strands() {
      const gone = new Set(),
        none = new Set(),
        s = state;
      if (!s) return;
      s.s.forEach((q, i) => {
        if (q.fault === 'open') gone.add(String(i ? 5 : 2));
        if (q.fault === 'comp') gone.add(String(i ? 6 : 1));
        if (q.wires === 2) none.add(String(i ? 6 : 1));
      });
      if (!s.s[1].on) for (const k of ['4', '5', '6']) if (k !== '4' || s.s[0].wires < 4) none.add(k);
      if (!s.s[0].on) for (const k of ['1', '2', '3']) none.add(k);
      for (const k in wires) {
        const on = none.has(k) ? -1 : free.sense ? 2 : gone.has(k) ? 1 : 0;
        wires[k].forEach((o, n) => {
          o.visible = n === on;
          o.userData.hidden = n !== on;
        });
      }
      const flip = s.polarity < 0;
      power.forEach((o, i) => {
        o.visible = !(o.userData.hidden = free.power);
        o.material = (i === 0) !== flip ? redM : blueM;
      });
      for (const o of slack) o.visible = !(o.userData.hidden = !free.power);
    }
    let state = null,
      near0 = null,
      cold = null;
    const info = {
      height: 0.41, center: 0.008, spread: 1.42, rise: -0.03, side: -1,
      azimuth: (st) => (st.cut ? -1.33 : st.explode ? -0.98 : state?.near ? -0.34 : -0.52),
      calls: [
        ['Заводская крышка', OX - 24, HY + 16, HZ + 78, oLid, false, 0],
        ['Преобразователь', OX - 10, HY - 18, HZ + 57, oPuck, true, 0],
        ['Соединительная головка', SX - 8, HY - 42, HZ + 32, [0, 0, 0], false, -1],
        ['Кабельный ввод', EX + 24, EY, 12, oGland, 'whole', -1],
        ['Удлинитель', SX, NY - 48, 16, oSens],
        ['Защитная гильза', SX, NY - 98, 18, oWell],
        ['Элементы Pt100', SX, NY - 184, 4, oSens, 'cut'],
        ['Трубопровод', SX + 60, PIPE + 22, 70, oPipe],
        ['Среда', SX - 14, PIPE - 12, 36, oPipe],
      ],
      modes: (st) => cut.set(st.cut ? [[1, 0, 0, mm(-SX) + 1e-5]] : null),
      off: () => cut.set(null),
      miss: () => false,
      poses: [
        { x: mm(OX), y: mm(HY - 4), z: mm(18), az: -1.2, ph: 1.4, rad: 0.36 },
        { x: mm(SX), y: mm(PIPE + 6), z: 0, az: -1.45, ph: 1.45, rad: 0.24 },
      ],
      // Крышка снята — кадр подходит к головке, прибор собран — общий вид
      fit(s) {
        const k = !!s.near;
        state = s;
        if (near0 === k) return false;
        near0 = k;
        info.height = k ? 0.176 : 0.41;
        info.center = k ? mm(HY - 16) : 0.008;
        return true;
      },
      dismantle: () => {
        return window.TempRazbor && state ? TempRazbor.plan({
              id: 'tt644', parts: parts(), OX, HY, HZ, SX, NY, EY,
              loose(k, on) {
                if (free[k] === on) return;
                free[k] = on;
                strands();
              },
            }) : null;
      },
      key: (s) => [s.lid, u.toFixed(3), s.alarm, s.T, ...s.s.map((q) => q.fault + q.on + q.wires), s.polarity, s.power > 0, s.near].join(),
      update(s) {
        state = s;
        // Разбирают закрытый прибор: первый шаг плана — крышка
        if (s.lid && window.__dismantle?.taken?.length) {
          s.lid = false;
          pose(0);
        }
        const now = performance.now(),
          to = s.lid ? 1 : 0;
        if (u !== to) {
          const dt = Math.min(0.05, (now - stamp) / 1000 || 0.016);
          pose(still.matches || s.snap ? to : Math.abs(to - u) < dt / 1.7 ? to : u + (Math.sign(to - u) * dt) / 1.7);
        }
        stamp = now;
        s.snap = false;
        dip(s.alarm === 'H');
        knobRow.base.x = mm(PUCK[0] + (s.alarm === 'H' ? -11.05 : -12.95));
        strands();
        wet.visible = wetTop.visible = s.s.some((q) => q.fault === 'leak');
        wet.userData.hidden = wetTop.userData.hidden = !wet.visible;
        const h = Math.max(0, Math.min(1, (s.T + 20) / 370));
        if (cold !== h) {
          cold = h;
          flowM.color.copy(cool).lerp(hot, h * h);
          flowM.userData.capColor?.isColor && flowM.userData.capColor.copy(flowM.color);
        }
        return true;
      },
    };
    live = parts;
    // Двойное касание: крышка — открыть и закрыть, движок — переключить уровень аварии
    const ray = new T.Raycaster();
    MachineKit.twice(canvas, (e) => {
      if (!group.visible || !state || window.__dismantle?.taken?.length) return;
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height), cam);
      const list = parts().map((p) => p.obj).filter((o) => o.visible && !(o.material?.transparent && o.name !== 'Среда')),
        hit = ray.intersectObjects(list, true).find((h) => h.object.material !== flowM)?.object;
      if (!hit) return;
      if (/Крышка головки|Уплотнение крышки/.test(hit.name)) canvas.dispatchEvent(new CustomEvent('temp:lid', { bubbles: true }));
      else if (hit.userData.dip || (state.lid && hit.userData.puck && onDip(ray, hit))) canvas.dispatchEvent(new CustomEvent('temp:dip', { bubbles: true }));
    });
    // Движок мал для пальца: берём касание рядом с ним
    function onDip(r, hit) {
      const p = r.intersectObject(hit, true)[0]?.point;
      return p && Math.hypot(p.x * 1000 - PUCK[0] + 12, p.y * 1000 - PUCK[1] + 18.5) < 7;
    }
    return info;
  }
  let live = () => [];
  /** Узлы сцены по условию: стенд подсвечивает деталь отказа. */
  const find = (test) => live().map((p) => p.obj).filter((o) => !o.userData.hidden && test(o));
  return { puck, build, find, POINTS, PUCK, body };
})();
