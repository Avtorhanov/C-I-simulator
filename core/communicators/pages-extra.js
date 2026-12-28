/*
Операции 3051 и 5300, которых нет в основных страницах.
5300 — РЭ 00809-0100-4530 ред. GF (10.2025), §5, §7.8–7.10, прил. B и C: Probe Type, Mounting Type, Volume, Near Zone, Probe End Projection,
 Verify Level, Restore Default Settings, Restart Device.
3051 — РЭ 00809-0100-4007 ред. BG (07.2024), §2.5, §5.5–5.6; дерево меню — 00809-0100-4774, прил. B: AO Transfer Function, Alarm/Saturation Levels,
 Scaled Variable, Range by Applying Pressure, Restore Factory Calibration.
Условно: числа заводских настроек, время перезапуска, форма экранов.
*/
function TrexExtra(h) {
  const { item, info, note, act, form, inpt, put, F, Q, M, H, U } = h,
    C = ConfigClone,
    s = () => h.s(),
    of = (list, v) => list.find((x) => x[0] === v)?.[1],
    pick = (id, t, list, v) => '<label>' + t + '<select id="' + id + '">' + list.map(([x, n]) => '<option value="' + x + '"' + (x === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>',
    chosen = (id) => document.getElementById(id).value,
    P = (v) => F(v / U[s().u], s().u === 'MPa' ? 3 : 2);
  const curves = [['lin', 'Linear'], ['sqrt', 'Square Root']],
    sats = [['std', 'Rosemount Standard'], ['namur', 'NAMUR'], ['cust', 'Custom']],
    shapes = Object.entries(M.shapes),
    lims = (l) => [l.la, l.ls, l.hs, l.ha].map((x) => F(x)).join(' / ');
  const add5300 = {
    rbasic: () => item('Volume', 'rvol', of(shapes, s().vol.type)) + item('Verify Level', 'rver'),
    rgeo: () => item('Mounting Type', 'rmnt', of(C.mounts, s().mnt)),
    recho: () => item('Near Zone', 'rnear', s().tnz ? 'Trimmed' : 'Factory') + item('Probe End Projection', 'rpep', s().pep.on ? 'On' : 'Off'),
    vars: () => (s().vol.type === 'none' ? '' : info('Volume', F(M.volume(s()), 2) + ' m³')),
    maint: () => item('Restart Device', 'rrest') + item('Restore Default Settings', 'rdef'),
    guided: () => item('Verify Level', 'rver') + item('Restart Device', 'rrest'),
  };
  const add3051 = {
    analog: () => item('Range by Applying Pressure', 'rba') + item('Alarm/Saturation Levels', 'sats', of(sats, s().sat)),
    pv: () => item('Scaled Variable', 'svar', F(H.scaled(s()), 2) + ' ' + s().sv.u),
    vars: () => info('Scaled Variable', F(H.scaled(s()), 2) + ' ' + s().sv.u),
    more: () => info('Scaled Variable', F(H.scaled(s()), 2) + ' ' + s().sv.u),
    maint: () => item('Restore Factory Calibration', 'rfc'),
  };
  const extend = (k, html) => html + ((h.i() === 2 ? add5300[k] : h.i() === 0 ? add3051[k] : null)?.() || '');
  function body(k) {
    const a = s();
    if (h.i() === 0)
      switch (k) {
        case 'xfer':
          return (
            put('Percent of Range', 'percent') + put('Analog Output', 'out') + form(pick('xf', 'AO Transfer Function', curves, a.xf) + act('Send', 'x:xf')) +
            note('Square Root — для перепада на сужающем устройстве: ток пропорционален расходу. Ниже 4 % выхода прибор держит ноль, возвращается выше 5 %. Корень извлекают в одном месте: в датчике или в РСУ.')
          );
        case 'sats':
          return (
            info('Low Alarm / Low Sat', F(a.lim.la) + ' / ' + F(a.lim.ls) + ' mA') + info('High Sat / High Alarm', F(a.lim.hs) + ' / ' + F(a.lim.ha) + ' mA') +
            form(
              pick('sat', 'Alarm and Saturation Levels', sats, a.sat) +
                inpt('Low Alarm', 'satla', F(a.lim.la), 'mA') + inpt('Low Saturation', 'satls', F(a.lim.ls), 'mA') + inpt('High Saturation', 'saths', F(a.lim.hs), 'mA') + inpt('High Alarm', 'satha', F(a.lim.ha), 'mA') +
                act('Send', 'x:sat'),
            ) +
            note('Поля действуют при Custom. Сторону аварии HIGH или LOW задаёт переключатель на плате. После смены уровней проверьте петлю в Loop Test током аварии.')
          );
        case 'svar': {
          const v = a.sv;
          return (
            info('Scaled Variable', F(H.scaled(a), 2) + ' ' + v.u) + put('Pressure', 'p') +
            form(
              '<label>SV Units<input id="svu" type="text" maxlength="8" autocomplete="off" value="' + String(v.u).replace(/[&<>"]/g, '') + '"></label>' + pick('svf', 'SV Transfer Function', curves, v.xf) +
                inpt('Pressure 1', 'svp1', Q(v.p1 / U[a.u]), a.u) + inpt('Scaled 1', 'svs1', Q(v.s1)) + inpt('Pressure 2', 'svp2', Q(v.p2 / U[a.u]), a.u) + inpt('Scaled 2', 'svs2', Q(v.s2)) + act('Send', 'x:sv'),
            ) +
            note('Прибор пересчитывает давление в уровень, массу или расход по двум точкам. На токовый выход это не влияет, пока Scaled Variable не назначена главной переменной. На стенде назначения нет.')
          );
        }
        case 'rba':
          return (
            put('Pressure', 'p') + info('Lower Range Value', P(a.l) + ' ' + a.u) + info('Upper Range Value', P(a.h) + ' ' + a.u) +
            form('<div class="row">' + h.btn('x:ra4', 'Set 4 mA') + h.btn('x:ra20', 'Set 20 mA') + '</div>') +
            note('Подайте давление и назначьте его точкой 4 или 20 мА. Точка 4 мА сдвигает всю шкалу, интервал сохраняется. Точка 20 мА меняет только верхний предел. Давление должно устояться.')
          );
        case 'rfc':
          return (
            put('Pressure', 'p') + form(act('Restore Sensor Trim', 'x:rfs') + act('Restore Analog Trim', 'x:rfa')) +
            note('Отменяет подстройки, сделанные на месте, и возвращает заводские. Нужна, если подстроили по неисправному эталону. После неё калибровку проверяют заново.', 'warn')
          );
      }
    if (h.i() !== 2) return null;
    switch (k) {
      case 'rptype':
        return form(pick('pt', 'Probe Type', C.probes, a.ptype) + act('Send', 'x:pt')) + note('Тип указан на бирке зонда. Его меняют, когда заменили зонд или поставили запасную головку. На стенде зонд — Rigid Single Lead.');
      case 'rmnt':
        return (
          form(pick('mnt', 'Mounting Type', C.mounts, a.mnt) + inpt('Inner Diameter', 'mid', Q(a.mid), 'mm') + inpt('Nozzle Height', 'mh', Q(a.mh), 'mm') + act('Send', 'x:mnt')) +
          note('Nozzle: диаметр и высота патрубка. Pipe/Chamber: внутренний диаметр камеры. Для Unknown и Direct/Bracket размеры не нужны.')
        );
      case 'rvol': {
        const v = a.vol;
        return (
          put('Level', 'level') + info('Volume', v.type === 'none' ? '—' : F(M.volume(a), 2) + ' m³') +
          form(pick('vt', 'Volume Calculation Method', shapes, v.type) + inpt('Tank Diameter', 'vw', Q(v.w), 'm') + inpt('Tank Length / Height', 'vl', Q(v.len), 'm') + inpt('Volume Offset', 'va', Q(v.add), 'm³') + act('Send', 'x:vol')) +
          note('Объём прибор считает по уровню и форме ёмкости. Для Sphere длина не нужна. Градуировочной таблицы Strap Table на стенде нет.')
        );
      }
      case 'rnear':
        return (
          put('Distance', 'dist') + put('Signal Strength', 'sig') + info('Near Zone', a.tnz ? 'Trimmed' : 'Factory') +
          form(act('Trim Near Zone', 'x:tnz') + act('Reset near zone trimming to factory settings', 'x:tnr')) +
          note('Гасит постоянную помеху от патрубка в верхней зоне. Перед подстройкой в ёмкости должен быть продукт, а его уровень — ниже 1 м от фланца.')
        );
      case 'rpep':
        return (
          put('Level', 'level') + info('Источник уровня', a.r?.pep ? 'Probe End' : 'Surface') +
          form(pick('pep', 'Probe End Projection', [['0', 'Off'], ['1', 'On']], a.pep.on ? '1' : '0') + inpt('Product Dielectric Constant', 'pepdc', Q(a.pep.dc)) + act('Send', 'x:pep')) +
          note('Для продукта с малой ДП: если поверхности не видно, прибор считает уровень по отражению от конца зонда. Точность держится на Probe Length и на ДП продукта.')
        );
      case 'rver': {
        const e = (a.pv - a.level) * 1000,
          bad = Math.abs(e) > 100;
        return (
          put('Level', 'level') + put('Замер вручную', 'real') + info('Расхождение', F(e, 0) + ' mm') +
          note(bad ? 'Больше 100 мм: поправка не нужна, ищите ошибку в Tank Height, Probe Length или в порогах.' : 'Сравните показание с замером на спокойной поверхности. Расхождение в пределах 100 мм можно снять поправкой Calibration Distance.', bad ? 'warn' : 'success') +
          item('Calibration Distance', 'rcd', F(a.cd * 1000, 0) + ' mm') + item('Geometry', 'rgeo', F(a.H, 3) + ' m')
        );
      }
      case 'rrest':
        return note('Прибор перезапускается и заново ищет поверхность. По РЭ это занимает до 60 с, на стенде 3 с. В это время выход стоит на токе аварии.', 'warn') + form(act('Restart Device', 'x:rest'));
      case 'rdef':
        return note('Все настройки вернутся к заводским. Сначала сохраните конфигурацию: Menu → Save Config.', 'warn') + form(act('Restore Default Settings', 'x:def'));
    }
    return null;
  }
  // Запись. Текст подтверждения или {err}
  function save(act, number) {
    const a = s(),
      ok = (v, lo, hi) => v >= lo && v <= hi,
      err = (t) => ({ err: t });
    switch (act.slice(2)) {
      case 'xf':
        a.xf = chosen('xf');
        a.zeroed = false;
        return 'AO Transfer Function · ' + of(curves, a.xf);
      case 'sat': {
        const k = chosen('sat'),
          l = k === 'cust' ? { la: number('satla'), ls: number('satls'), hs: number('saths'), ha: number('satha') } : { ...H.levels[k] },
          bad = H.levelsBad(l);
        if (bad) return err(bad);
        Object.assign(a, { sat: k, lim: l });
        return 'Alarm/Saturation · ' + lims(l) + ' mA';
      }
      case 'sv': {
        const v = { p1: number('svp1') * U[a.u], s1: number('svs1'), p2: number('svp2') * U[a.u], s2: number('svs2'), u: chosen('svu').trim().slice(0, 8), xf: chosen('svf') };
        if (!(ok(v.p1, 0, 2e6) && ok(v.p2, 0, 2e6) && v.p2 - v.p1 >= 1e4)) return err('Давление 0–20 bar, вторая точка выше первой не меньше чем на 0,1 bar');
        if (!(Number.isFinite(v.s1) && Number.isFinite(v.s2) && v.s1 !== v.s2)) return err('Введите разные значения Scaled 1 и Scaled 2');
        if (!v.u) return err('Введите единицы, до 8 знаков');
        a.sv = v;
        return 'Scaled Variable · ' + F(H.scaled(a), 2) + ' ' + v.u;
      }
      case 'ra4':
      case 'ra20': {
        const p = Math.round(a.pv),
          l = act === 'x:ra4' ? p : a.l,
          u = act === 'x:ra4' ? p + a.h - a.l : p;
        if (a.fix != null) return err('Завершите Loop Test');
        if (Math.abs(a.pv - H.raw(a)) > 2000) return err('Давление ещё не установилось');
        if (!(l >= -5e4 && u <= 2.05e6 && u - l >= 1e4)) return err('Шкала вышла бы за пределы сенсора 0–20 bar');
        Object.assign(a, { l: Math.max(0, l), h: Math.min(2e6, u) });
        return 'Range · ' + P(a.l) + ' … ' + P(a.h) + ' ' + a.u;
      }
      case 'rfs':
        Object.assign(a, { sg: 1, bias: 0, low: null });
        return 'Restore Sensor Trim';
      case 'rfa':
        a.trim = { z: 0, g: 1 };
        return 'Restore Analog Trim';
      case 'pt':
        a.ptype = chosen('pt');
        return 'Probe Type · ' + of(C.probes, a.ptype);
      case 'mnt': {
        const m = chosen('mnt'),
          d = number('mid'),
          y = number('mh');
        if ((m === 'pipe' || m === 'nozzle') && !ok(d, 20, 500)) return err('Inner Diameter 20–500 мм');
        if (m === 'nozzle' && !ok(y, 10, 1000)) return err('Nozzle Height 10–1000 мм');
        Object.assign(a, { mnt: m, mid: d || 0, mh: y || 0 });
        return 'Mounting Type · ' + of(C.mounts, m);
      }
      case 'vol': {
        const v = { type: chosen('vt'), w: number('vw'), len: number('vl'), add: number('va') };
        if (v.type !== 'none' && !(ok(v.w, 0.2, 10) && ok(v.len, 0, 30) && ok(v.add, -10, 100))) return err('Диаметр 0,2–10 м, длина 0–30 м, Offset от −10 до 100 м³');
        a.vol = v;
        return 'Volume · ' + of(shapes, v.type);
      }
      case 'tnz': {
        const bad = M.trimNear(a);
        return bad ? err(bad) : 'Trim Near Zone';
      }
      case 'tnr':
        a.tnz = false;
        return 'Near Zone · Factory';
      case 'pep': {
        const dc = number('pepdc');
        if (!ok(dc, 1.2, 10)) return err('Product Dielectric Constant 1,2–10');
        a.pep = { on: chosen('pep') === '1', dc };
        return 'Probe End Projection · ' + (a.pep.on ? 'On' : 'Off');
      }
      case 'rest':
        if (a.fix != null) return err('Завершите Loop Test');
        a.boot = 3;
        return 'Restart Device';
      case 'def':
        if (a.fix != null) return err('Завершите Loop Test');
        C.restore(a);
        return 'Restore Default Settings';
    }
  }
  return {
    body, extend, save,
    isSave: (a) => a.startsWith('x:'),
    pages: {
      xfer: 'AO Transfer Function', sats: 'Alarm/Saturation Levels', svar: 'Scaled Variable', rba: 'Range by Applying Pressure', rfc: 'Restore Factory Calibration',
      rptype: 'Probe Type', rmnt: 'Mounting Type', rvol: 'Volume', rnear: 'Near Zone', rpep: 'Probe End Projection', rver: 'Verify Level', rrest: 'Restart Device', rdef: 'Restore Default Settings',
    },
    hints: {
      xfer: 'Передаточная функция выхода: линейная или корень', sats: 'Уровни насыщения и аварии токового выхода', svar: 'Пересчёт давления в уровень, массу или расход', rba: 'Диапазон по поданному давлению', rfc: 'Вернуть заводскую калибровку',
      rptype: 'Тип зонда', rmnt: 'Вид монтажа и размеры патрубка', rvol: 'Расчёт объёма по форме ёмкости', rnear: 'Помехи у фланца', rpep: 'Уровень по концу зонда для слабого отражателя', rver: 'Сверка уровня с замером', rrest: 'Перезапуск прибора', rdef: 'Сброс настроек к заводским',
      'x:tnz': 'Погасить помеху в пределах 1 м от фланца', 'x:tnr': 'Вернуть заводские настройки ближней зоны',
    },
  };
}
