/*
Резервуар и выносная камера уровнемеров: внутренний профиль стенки и форма налитого продукта. Без three.js, проверяется тестом.
Миллиметры сцены: 100 мм = 1 м, ноль — нулевой уровень, FACE — привалочная плоскость фланца (3 м).
Профиль: [радиус, высота] от оси по днищу, обечайке, верхнему днищу и патрубку до фланца.
*/
const LevelTank = (() => {
  const FACE = 300,
    GAP = 0.4, // зазор продукта до стенки: поверхности не мерцают
    OPEN = 1.16, // половина угла выреза в стенке, рад
    pi = Math.PI;
  // Четверть эллипса от радиуса r0 до обечайки (r = a)
  const dome = (a, y0, b, r0, n = 12) => {
    const t0 = Math.asin(r0 / a);
    return Array.from({ length: n + 1 }, (_, j) => {
      const t = t0 + ((pi / 2 - t0) * j) / n;
      return [a * Math.sin(t), y0 + b * Math.cos(t)];
    });
  };
  // Резервуар: neck — радиус отверстия патрубка, hole — радиус отверстия в днище под патрубок
  function tank(neck, hole) {
    const top = 232,
      low = 17,
      inner = [...dome(100, low, -47, 0), ...dome(100, top, 33.5, hole).reverse()],
      outer = [...dome(104, low, -51, 0), ...dome(104, top, 37.5, hole).reverse()],
      lip = inner.at(-1)[1];
    return { wall: [...outer, ...inner.slice().reverse()], bore: [...inner, [neck, lip], [neck, FACE]], open: [-99, lip], lip };
  }
  // Камера: глухой фланец снизу, труба с вырезом между фланцами, ответный фланец сверху
  const chamber = {
    wall: [[22, -4], [27, -4], [27, 289], [22, 289]],
    bore: [[0, -3.5], [22, -3.5], [22, 288.5], [25, 288.5], [25, FACE]],
    open: [8.5, 288.5],
  };
  // Профиль, отодвинутый внутрь на GAP
  function inset(p) {
    const n = p.slice(1).map(([r, y], j) => {
      const dr = r - p[j][0], dy = y - p[j][1], l = Math.hypot(dr, dy);
      return [-dy / l, dr / l];
    });
    return p.map(([r, y], j) => {
      const a = n[Math.max(0, j - 1)], b = n[Math.min(n.length - 1, j)], k = GAP / (1 + a[0] * b[0] + a[1] * b[1]);
      return [r && r + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k];
    });
  }
  /*
  Продукт до высоты level: { body: [{pos, idx}], top: {pos, idx}, y }.
  Где в стенке вырез, продукт срезан плоскостью между кромками выреза. Выше и ниже сечение круглое,
  а на разрезе — без вынутой четверти. az — середина выреза, side — сторона четверти, как в MachineKit.section.
  */
  function fill(shape, level, { az = 0, side = 1, cut = false } = {}) {
    const y = Math.max(shape.bore[0][1] + 1, Math.min(level, (shape.face ?? FACE) - GAP)),
      [lo, hi] = shape.open,
      full = cut ? 'pie' : 'round',
      line = inset(shape.bore),
      rings = [];
    // Кольца: точки профиля, границы выреза и зеркало
    const put = (r, h) => {
      const last = rings.at(-1),
        type = h < lo || (h === lo && !last) ? full : h > hi - GAP / 2 ? full : 'chord';
      if (last && last.type !== type) rings.push({ r, y: h, type: last.type, turn: true });
      rings.push({ r, y: h, type, turn: !!last && last.type !== type });
    };
    for (let j = 0; j < line.length; j++) {
      const [r, h] = line[j], prev = line[j - 1];
      if (prev && prev[1] < lo && h > lo && y > lo) put(prev[0] + ((r - prev[0]) * (lo - prev[1])) / (h - prev[1]), lo);
      if (h > y) {
        put(prev[0] + ((r - prev[0]) * (y - prev[1])) / (h - prev[1]), y);
        break;
      }
      put(r, h);
    }
    if (rings.at(-1).y < y) put(rings.at(-1).r, y);
    const F = 24, R = 72;
    // Контур сечения: сначала передняя часть, затем остальная дуга
    function ring({ r, y: h, type }) {
      const pie = type === 'pie', c = pie ? (-side * pi) / 4 : az, w = pie ? pi / 4 : OPEN, at = (a) => [r * Math.sin(a), h, r * Math.cos(a)];
      const from = at(c - w), to = at(c + w), mix = (p, q, t) => p.map((v, j) => v + (q[j] - v) * t),
        front = [], back = [];
      for (let j = 0; j <= F; j++) {
        const t = j / F;
        front.push(type === 'round' ? at(c - w + 2 * w * t) : pie ? (t < 0.5 ? mix(from, [0, h, 0], 2 * t) : mix([0, h, 0], to, 2 * t - 1)) : mix(from, to, t));
      }
      for (let j = 0; j <= R; j++) back.push(at(c + w + ((2 * pi - 2 * w) * j) / R));
      return [front, back];
    }
    const body = [], loops = rings.map(ring);
    // Гладкие участки склеены отдельно: на изломах профиля нормали не усредняются
    const sharp = (j) => {
      if (rings[j].turn) return true;
      const p = rings[j - 1], q = rings[j], s = rings[j + 1], a = Math.atan2(q.y - p.y, q.r - p.r), b = Math.atan2(s.y - q.y, s.r - q.r);
      return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > 0.6;
    };
    for (let from = 0, j = 1; j < rings.length; j++) {
      if (j < rings.length - 1 && !sharp(j)) continue;
      for (const part of [0, 1]) {
        const pos = [], idx = [], n = loops[from][part].length;
        for (let k = from; k <= j; k++) for (const p of loops[k][part]) pos.push(...p);
        for (let k = 0; k < j - from; k++)
          for (let i = 0; i < n - 1; i++) {
            const a = k * n + i, b = a + n;
            idx.push(a, a + 1, b, a + 1, b + 1, b);
          }
        body.push({ pos, idx });
      }
      from = j;
    }
    const edge = loops.at(-1).flat(), pos = [0, y, 0], idx = [];
    for (const p of edge) pos.push(...p);
    for (let j = 1; j < edge.length; j++) idx.push(0, j, j + 1);
    return { body, top: { pos, idx }, y };
  }
  // Продукт в горизонтальной трубе радиуса r: ось на высоте h, участок a…b вдоль x. null — труба сухая
  function pipe(h, r, a, b, level) {
    const q = Math.min(level - h, r - GAP), R = r - GAP;
    if (q <= -R) return null;
    const n = 32, w = q >= R ? pi : pi - Math.acos(q / R), pos = [], idx = [];
    for (const x of [a, b]) for (let j = 0; j <= n; j++) {
      const t = -w + (2 * w * j) / n;
      pos.push(x, h - R * Math.cos(t), R * Math.sin(t));
    }
    const m = n + 1;
    for (let j = 0; j < m; j++) {
      const k = (j + 1) % m;
      idx.push(j, j + m, k, k, j + m, k + m);
      if (j > 0 && j < n) idx.push(0, j, j + 1, m, m + j + 1, m + j);
    }
    return { pos, idx };
  }
  // Вводы камеры: высота оси, радиус прохода, место затвора и конец отвода к ёмкости
  const inlets = { low: 30, up: 250, r: 9, from: 21.5, gate: 88, end: 146 };
  // Шпиндель отсечного вентиля: 3 оборота, шаг резьбы 6 мм. u — положение 0…1, угол и ход жёстко связаны
  const screw = { turns: 3, pitch: 6 };
  function stem(u) {
    const angle = 2 * pi * screw.turns * u * u * (3 - 2 * u);
    return { angle, lift: (screw.pitch * angle) / (2 * pi) };
  }
  return { FACE, OPEN, GAP, tank, chamber, fill, pipe, inlets, screw, stem };
})();
if (typeof module !== 'undefined') module.exports = LevelTank;
