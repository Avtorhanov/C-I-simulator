/* Принципиальная схема температурника: датчики → коммутатор и АЦП → процессор → ЦАП и HART → петля 4–20 мА.
   Структура — 12.5323.000.00 РЭ, п. 1.4 (с. 21–22), клеммы — рис. И.2 (с. 51). Обозначения блоков условные. */
const TempScheme = (() => {
  const n = (v, d = 1) => (v == null ? '—' : v.toFixed(d).replace('.', ',').replace('-', '−'));
  const RED = '#ff7468', WHITE = '#eef3f6', YEL = '#ffd65a', BLK = '#8fa0ad';
  return (s, r, M) => {
    const u = { C: '°C', F: '°F', R: '°R', K: 'K' }[s.unit] || '°C',
      T = (v) => n(M.toUnit(v, s.unit)) + ' ' + u,
      live = !/off|boot/.test(r.status),
      txt = (x, y, t, o = '') => '<text x="' + x + '" y="' + y + '" ' + o + '>' + t + '</text>',
      box = (x, y, w, h, a, b, cls = '') => '<g class="' + cls + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/>' + txt(x + w / 2, y + h / 2 - (b ? 3 : -4), a, 'text-anchor="middle" class="b"') + (b ? txt(x + w / 2, y + h / 2 + 12, b, 'text-anchor="middle" class="s"') : '') + '</g>',
      path = (d, c, o = '') => '<path d="' + d + '" stroke="' + c + '" ' + o + '/>';
    let g = '';
    s.s.forEach((q, i) => {
      const y0 = i ? 196 : 62,
        ys = [0, 26, 78].map((v) => y0 + (i ? 78 - v : v)), // клеммы 1,2 — пара, 3 — одиночная; у датчика 2 зеркально
        col = i ? [BLK, BLK, YEL] : [RED, RED, WHITE],
        mid = (ys[1] + ys[2]) / 2,
        cut = q.fault === 'open' ? 1 : q.fault === 'comp' ? 0 : -1,
        off = !q.on,
        dash = '" stroke-dasharray="3 5';
      g += '<g' + (off ? ' opacity=".3"' : '') + '>';
      for (const k of [0, 1, 2]) {
        if (k === 0 && q.wires === 2) continue;
        const end = k === 2 ? ys[2] : ys[1],
          c = q.fault === 'swap' && k ? col[3 - k] : col[k];
        g += path('M44 ' + end + (k === 0 ? 'V' + ys[0] : '') + 'H' + (cut === k ? 92 : 120), c, 'fill="none" stroke-width="2.4"') + (cut === k ? path('M99 ' + (ys[k] - 6) + 'l12 12m0-12l-12 12', '#ff9a3d', 'stroke-width="2.6"') : '');
      }
      // Чувствительный элемент
      g += path('M44 ' + ys[1] + 'V' + (mid - 15) * 1 + 'M44 ' + (mid + 15) + 'V' + ys[2], '#9db4c4', 'stroke-width="2"') + '<rect x="37" y="' + (mid - 15) + '" width="14" height="30" rx="2" fill="none" stroke="' + (q.fault === 'short' || q.fault === 'drift' ? '#ff9a3d' : '#cfe1ec') + '" stroke-width="2"/>' + path('M29 ' + (mid + 13) + 'L58 ' + (mid - 14) + 'm-7 1l7-1-1 7', '#cfe1ec', 'fill="none" stroke-width="1.6"');
      if (q.fault === 'short') g += path('M62 ' + ys[1] + 'V' + ys[2], '#ff9a3d', 'stroke-width="3"');
      if (q.fault === 'leak') g += path('M78 ' + ys[2] + 'q-8 12 0 16q8-4 0-16', '#6cc7ff', 'fill="#6cc7ff"');
      g += txt(12, i ? y0 + 100 : y0 - 14, 'Датчик ' + (i + 1) + ' · Pt100', 'class="b"');
      g += txt(96, mid + 5, (r.R[i] == null ? '—' : n(r.R[i])) + ' Ом', 'class="v" text-anchor="middle"');
      [0, 1, 2].forEach((k) => (g += '<circle cx="124" cy="' + ys[k] + '" r="4.5" fill="#dfe6ea"/>' + txt(133, ys[k] + 4, String(i ? 6 - k : k + 1), 'class="s"')));
      g += '</g>';
      void dash;
    });
    g += '<rect x="146" y="40" width="150" height="250" rx="12" class="case"/>' + txt(221, 57, 'Преобразователь', 'text-anchor="middle" class="s"');
    g += box(156, 70, 60, 46, 'Комм.', '1–6') + box(156, 146, 60, 46, 'АЦП', '24 бит') + box(156, 222, 60, 46, 'Клеммы', r.terminal == null ? '—' : T(r.terminal)) + box(228, 70, 58, 122, 'МП', live ? T(r.pv) : 'нет пит.') + box(228, 222, 58, 46, 'ЦАП', s.alarm === 'H' ? 'авария H' : 'авария L');
    g += '<g class="w"><path d="M186 116v30M216 169h12M186 222v-30M257 192v30"/></g>';
    // Петля: источник, резистор, коммуникатор
    const bad = s.polarity < 0;
    g += '<g class="w loop"><path d="M286 236H336V120M286 258H336V300M336 300V312H384V262M384 214V120H336"/></g>';
    g += txt(300, 230, bad ? '−' : '+', 'class="b"') + txt(300, 274, bad ? '+' : '−', 'class="b"');
    g += box(318, 90, 84, 34, n(s.power, 1) + ' В', 'источник') + box(352, 214, 46, 48, s.loopR, 'Ом') + '<circle cx="336" cy="176" r="19" class="amp"/>' + txt(336, 181, 'мА', 'text-anchor="middle" class="b"');
    g += txt(362, 172, n(r.mA, 2), 'class="big"') + txt(362, 188, 'мА', 'class="s"');
    g += txt(206, 336, r.hart.ok ? 'HART: связь есть' : 'HART: ' + r.hart.why, 'text-anchor="middle" class="s"');
    return '<svg class="tScheme" viewBox="0 0 412 346" role="img" aria-label="Схема: датчики, преобразователь, петля. Ток ' + n(r.mA, 2) + ' мА">' + g + '</svg>';
  };
})();
