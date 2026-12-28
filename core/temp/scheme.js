/* Принципиальная схема температурника: датчики → коммутатор и АЦП → процессор → ЦАП и HART → петля 4–20 мА.
   Структура — 12.5323.000.00 РЭ, п. 1.4 (с. 21–22), клеммы — рис. И.2 (с. 51). Обозначения блоков условные. */
const TempScheme = (() => {
  const n = (v, d = 1) => (v == null ? '—' : v.toFixed(d).replace(/^-(0(\.0+)?)$/, '$1').replace('.', ',').replace('-', '−'));
  const RED = '#ff7468', WHITE = '#eef3f6', YEL = '#ffd65a', BLK = '#8fa0ad';
  return (s, r, M) => {
    const u = { C: '°C', F: '°F', R: '°R', K: 'K' }[s.unit] || '°C',
      T = (v) => n(M.toUnit(v, s.unit)) + ' ' + u,
      live = !/off|boot/.test(r.status),
      txt = (x, y, t, o = '') => '<text x="' + x + '" y="' + y + '" ' + o + '>' + t + '</text>',
      box = (x, y, w, h, a, b, cls = '') => '<g class="' + cls + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/>' + txt(x + w / 2, y + h / 2 - (b ? 3 : -4), a, 'text-anchor="middle" class="b"') + (b ? txt(x + w / 2, y + h / 2 + 12, b, 'text-anchor="middle" class="s"') : '') + '</g>',
      path = (d, c, o = '') => '<path d="' + d + '" stroke="' + c + '" ' + o + '/>';
    let g = '';
    // Датчики сверху, жилы идут вниз на клеммы 1–6: у датчика 1 пара слева, у датчика 2 справа
    s.s.forEach((q, i) => {
      const X = i ? [322, 294, 212] : [38, 66, 148], // конец пары, вторая жила пары, одиночная
        N = i ? [6, 5, 4] : [1, 2, 3],
        col = i ? [BLK, BLK, YEL] : [RED, RED, WHITE],
        mid = (X[1] + X[2]) / 2,
        bad = q.fault === 'open' ? 1 : q.fault === 'comp' ? 0 : -1,
        dir = i ? -1 : 1,
        hot = q.fault === 'short' || q.fault === 'drift';
      g += '<g' + (q.on ? '' : ' opacity=".3"') + '>' + txt((X[0] + X[2]) / 2, 16, 'Датчик ' + (i + 1) + ' · Pt100', 'text-anchor="middle" class="b"');
      g += path('M' + X[0] + ' 44H' + (mid - 19 * dir) + 'M' + (mid + 19 * dir) + ' 44H' + X[2], '#9db4c4', 'stroke-width="2"');
      g += '<rect x="' + (mid - 19) + '" y="36" width="38" height="16" rx="2" fill="none" ' + (hot ? 'class="hot"' : '') + '/>' + path('M' + (mid - 19) + ' 58L' + (mid + 17) + ' 30m-8 1l8-1-3 8', '#cfe1ec', 'fill="none" stroke-width="1.6"');
      if (q.fault === 'short') g += path('M' + (mid - 28) + ' 44V62H' + (mid + 28) + 'V44', '#ff9a3d', 'fill="none" stroke-width="3"');
      [0, 1, 2].forEach((k) => {
        if (!k && q.wires === 2) return;
        const c = q.fault === 'swap' && k ? col[3 - k] : col[k];
        g += path('M' + X[k] + ' 44V' + (bad === k ? 92 : 116), c, 'stroke-width="3"') + (bad === k ? path('M' + (X[k] - 6) + ' 95l12 12m0-12l-12 12', '#ff9a3d', 'stroke-width="2.6"') : '');
      });
      if (q.fault === 'leak') g += path('M' + (X[2] - 12 * dir) + ' 92q-9 13 0 18q9-5 0-18', '#6cc7ff', 'fill="#6cc7ff"') + txt(X[2] - 24 * dir, 106, 'утечка', 'class="s" text-anchor="' + (i ? 'start' : 'end') + '"');
      g += txt(mid, 82, (r.R[i] == null ? '—' : n(r.R[i])) + ' Ом', 'class="v" text-anchor="middle"') + txt(mid, 99, i || q.fault !== 'leak' ? (r[i ? 'S2' : 'S1'] == null ? '' : T(r[i ? 'S2' : 'S1'])) : '', 'class="s" text-anchor="middle"');
      X.forEach((x, k) => (g += '<circle cx="' + x + '" cy="120" r="5" fill="#dfe6ea"/>' + txt(x, 138, String(N[k]), 'class="s" text-anchor="middle"')));
      g += '</g>';
    });
    g += '<rect x="10" y="120" width="340" height="188" rx="12" class="case"/>';
    g += box(24, 148, 130, 38, 'Коммутатор', 'клеммы 1–6') + box(206, 148, 130, 38, 'Датчик клемм', r.terminal == null ? '—' : T(r.terminal)) + box(24, 200, 130, 38, 'АЦП', 'Ом в код') + box(206, 200, 130, 38, 'Микропроцессор', live ? 'PV ' + T(r.pv) : 'нет питания') + box(24, 252, 130, 38, 'Модем HART', r.hart.ok ? 'связь есть' : 'связи нет') + box(206, 252, 130, 38, 'ЦАП 4–20 мА', s.alarm === 'H' ? 'авария H' : 'авария L');
    g += '<g class="w"><path d="M89 186v14M206 167h-26v44h-26M154 226h52M271 238v14M154 271h52"/></g>';
    // Петля: источник, миллиамперметр, резистор
    const back = s.polarity < 0;
    g += '<g class="w loop"><path d="M236 290V346H60V368M60 404V440H306V290"/></g><circle cx="236" cy="308" r="5" fill="#dfe6ea"/><circle cx="306" cy="308" r="5" fill="#dfe6ea"/>';
    g += txt(222, 328, back ? '−' : '+', 'class="big n"') + txt(316, 328, back ? '+' : '−', 'class="big n"');
    g += box(18, 368, 84, 36, n(s.power, 1) + ' В', 'источник') + box(150, 422, 66, 36, s.loopR + ' Ом', 'HART') + '<circle cx="146" cy="346" r="17" class="amp"/>' + txt(146, 351, 'мА', 'text-anchor="middle" class="b"');
    g += txt(204, 392, n(r.mA, 2) + ' мА', 'class="big" text-anchor="middle"') + txt(204, 409, 'на клеммах ' + n(r.V, 1) + ' В', 'class="s" text-anchor="middle"');
    return '<svg class="tScheme" viewBox="0 0 360 466" role="img" aria-label="Схема: датчики, преобразователь, петля. Ток ' + n(r.mA, 2) + ' мА">' + g + '</svg>';
  };
})();
