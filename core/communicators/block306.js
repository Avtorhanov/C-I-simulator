// Rosemount 306 под датчик 3051T: 1 вентиль с дренажным винтом или 2 вентиля. Тела — manifold306.js (tools/bodies/manifold.js).
// Наружная форма и места вентилей по чертежам 00813-0100-4733 NB, с. 3, 24, 25. Ход каналов внутри и детали сальника условные.
function Manifold306({ T, M, G, mm, V, lab, add, disc, cut, socket }) {
  const mat = (m) => cut.wrap(m),
    steel = mat(M.stainless()),
    bright = mat(M.steel()),
    dark = mat(M.steelDark()),
    pack = mat(M.satin({ color: 0xe9e4d2 })),
    ring = (c) => mat(M.paint({ color: c })),
    media = () => mat(M.paint({ color: 0xffffff, roughness: 0.5 })),
    line = media(),
    room = media(),
    out = media(),
    hot = new T.Color(0xf0a13a),
    spun = new T.Quaternion(),
    along = new T.Vector3(0, 1, 0),
    off = new T.Color(0x3d474e);
  function body(key) {
    const [n, , blob] = RoseBodies.m306[key],
      raw = Uint8Array.from(atob(blob), (v) => v.charCodeAt(0)).buffer,
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(raw, 0, n * 3), (v) => v / 50000), 3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(raw.slice(n * 6)), 1));
    g.computeVertexNormals();
    return g;
  }
  // y0 — низ блока на стенде, lift — на сколько поднят датчик. Пара [высота, сторона по z]: вентили лежат в плоскости разреза.
  const kinds = {
    1: { y0: 49, lift: 90.5, iso: [64, 1], bleed: [80, -1] },
    2: { y0: 67.5, lift: 98, iso: [33, 1], bleed: [47, -1] },
  };
  const sets = {};
  for (const n of [1, 2]) {
    const k = kinds[n],
      from = lab.parts.length,
      strokes = [];
    // Подвижная деталь идёт по оси и вращается вокруг неё: угол связан с ходом резьбой.
    const screw = (id, d, part) => strokes.push({ id, d, part, z: part.obj.position.z, rest: part.obj.quaternion.clone() });
    // У одновентильного входной вентиль стоит с другой стороны корпуса, поэтому поворот обратный.
    const a = n === 1 ? 'r' : 'l';
    add('Блок Rosemount 306', body('m' + n + '_block'), steel, [0, k.y0, 0], a, [0, 0, 0], true);
    add('Среда до входного', body('m' + n + '_proc'), line, [0, k.y0, 0], a);
    add('Среда за входным', body('m' + n + '_cham'), room, [0, k.y0, 0], a);
    add('Сброс', body('m' + n + '_vent'), out, [0, k.y0, 0], a);
    if (n === 1) disc('Штуцер процесса', dark, [0, 56, 0], 17, 22, 'y', [0, 0, 0], true, 10.6, 6);
    else disc('Ниппель процесса', dark, [0, 65, 0], 8.9, 39, 'y', [0, -8, 0], true, 4);
    const valve = (title, [y, d], id, color) => {
      const z = (v) => [0, k.y0 + y, d * v],
        o = [0, 0, d * 34],
        ax = d > 0 ? 'z' : 'nz',
        own = (q) => ((q.userData.valve = id), q),
        turned = (name, m, pts, at = 19) => own(add(name, G.lathe(pts.map(V), 40), m, z(at), ax, o, true));
      turned(title, steel, [[2.8, -9], [6.9, -9], [6.9, 0], [9.6, 0], [9.6, 12], [8, 13], [8, 26], [5.3, 26], [5.3, 0], [2.8, -1]]);
      turned('Набивка сальника', pack, [[2.65, 0.4], [5.2, 0.4], [5.2, 11], [2.65, 11]]);
      turned('Гайка сальника', dark, [[2.8, 11.3], [5.2, 11.3], [5.2, 26.2], [8.4, 26.2], [8.4, 33], [2.8, 33]]);
      turned('Кольцо вентиля', ring(color), [[8.05, 14], [9.3, 14], [9.3, 21], [8.05, 21]]);
      const stem = turned('Шпиндель', bright, [[0, -1.6], [1.2, -1.2], [2.5, 3], [2.5, 74], [0, 74]], 5),
        bar = new T.CylinderGeometry(mm(4.4), mm(4.4), mm(45), 24);
      bar.rotateX(Math.PI / 2);
      const grip = own(add('Рукоятка', bar, bright, z(79), ax, o, true));
      for (const q of [stem, grip]) screw(id, d, lab.parts.find((p) => p.obj === q));
    };
    valve('Входной вентиль', k.iso, 'iso', 0x2f8fe0);
    if (n === 2) valve('Дренажный вентиль', k.bleed, 'bleed', 0xd8382e);
    else {
      const y = k.y0 + 80;
      add('Дренажный винт', G.lathe([[0, -10.8], [1, -10.6], [3.7, -7], [3.7, 0], [7, 0], [7, 8], [0, 8]].map(V), 6), bright, [0, y, -19], 'nz', [0, 0, -30], true);
      lab.parts.at(-1).obj.userData.valve = 'bleed';
      screw('bleed', -1, lab.parts.at(-1));
    }
    sets[n] = { own: lab.parts.slice(from), strokes };
  }
  return {
    show(n) {
      for (const m in sets) sets[m].own.forEach(({ obj }) => (obj.visible = !(obj.userData.hidden = +m !== n)));
      socket.visible = !(socket.userData.hidden = !n);
      return n ? kinds[n].lift : 0;
    },
    calls(n) {
      const k = kinds[n];
      return [
        ['Входной', 0, k.y0 + k.iso[0], 60, [0, 0, 34]],
        [n === 1 ? 'Дренажный винт' : 'Дренаж', 0, k.y0 + k.bleed[0], n === 1 ? -26 : -60, [0, 0, -32]],
      ];
    },
    update(s) {
      const x = Math.min(1, s.p ? s.pc / s.p : s.pc / 1e5);
      line.color.lerpColors(off, hot, s.p > 0 ? 1 : 0);
      room.color.lerpColors(off, hot, x);
      out.color.lerpColors(off, hot, s.bleed && s.pc > 2000 ? x : 0);
      for (const m of [line, room, out]) m.userData.capColor?.copy(m.color);
      for (const { id, d, part, z, rest } of sets[s.mf].strokes) {
        const x = s.turn ? s.turn.at(id) : +s[id];
        part.base.z = z + x * d * mm(3.2);
        part.obj.quaternion.copy(rest).multiply(spun.setFromAxisAngle(along, ValveTurn.angle(x)));
      }
    },
  };
}
