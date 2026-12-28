/*
Mobile adaptation of the supplied lab template. SI plant, mm drawings converted to m.
3051T envelope 0.189 x 0.104 x 0.126 m (00809-0100-4051 AA, p.105).
DVC6200 cover width 0.1481 m (D103543X012 fig 1). The linked single-acting
bench actuator (D=0.20 m effective, 0.038 m stroke) and pipeline are illustrative.
3051 sensor trim: PV = p_sensor*sg + bias; analog trim: mA = dac.z + dac.g*(trim.z + trim.g*AO).
3051: process line, boss, hex, separator, pressure cell, neck, electronics,
display, cast covers, gland, screws. Valve: pipe, flanges, bolts, body, seat,
plug, bonnet, stem, yoke, spring, diaphragm, case, DVC, terminal box, gauges, tube.
PV follows p+b through first order lag. AO=0.004+0.016*(PV-LRV)/(URV-LRV).
Valve: limited PI + feedforward, dp/dt=(p_cmd-p)/tau, m*x''=A*p-k*x-c*x'-F0.
Measured position drives PI and deviation timer. A mechanical jam fixes x.
*/

const HartModel = (() => {
  const clamp = (v, l = 0, h = 1) => Math.min(h, Math.max(l, v));
  const approach = (x, to, tau, dt) => (tau > 0 ? to + (x - to) * Math.exp(-dt / tau) : to);
  const A = Math.PI * 0.1 ** 2,
    L = 0.038,
    K = 82000,
    pre = 1600,
    ps = 300000,
    eq = (x) => (pre + K * x) / A;
  // Насыщение и авария, мА: 3051, РЭ 00809-0100-4007 ред. BG, табл. 2-6…2-8
  const levels = {
    std: { la: 3.75, ls: 3.9, hs: 20.8, ha: 21.75 },
    namur: { la: 3.6, ls: 3.8, hs: 20.5, ha: 22.5 },
  };
  // Свои уровни: границы табл. 2-8, авария отстоит от насыщения не меньше чем на 0,1 мА
  function levelsBad({ la, ls, hs, ha }) {
    const ok = (v, a, b) => v >= a && v <= b;
    if (!ok(la, 3.6, 3.8) || !ok(ls, 3.7, 3.9)) return 'Low Alarm 3,6–3,8 мА, Low Saturation 3,7–3,9 мА';
    if (!ok(ha, 20.2, 23) || !ok(hs, 20.1, 22.9)) return 'High Alarm 20,2–23,0 мА, High Saturation 20,1–22,9 мА';
    if (ls - la < 0.0999 || ha - hs < 0.0999) return 'Авария должна отстоять от насыщения не меньше чем на 0,1 мА';
    return '';
  }
  function init(i) {
    return {
      i,
      tag: i ? 'FV-201' : 'PT-101',
      online: true,
      probes: 3,
      stack: ['overview'],
      fault: false,
      events: [],
      protected: false,
      ...(i
        ? {
            I: 0.016,
            x: 0.75 * L,
            v: 0,
            pa: eq(0.75 * L),
            drive: eq(0.75 * L) / ps,
            integ: 0,
            sp: 0.75,
            timer: 0,
            alert: false,
            service: true,
            rev: false,
            hold: 0.75,
            cal: null,
            last: '—',
            threshold: 5,
            delay: 2,
            db: 1,
            lo: 0,
            hi: L,
          }
        : {
            // span — погрешность наклона сенсора; sg и bias — подстройка; low — нижняя точка подстройки
            p: 5e5,
            // Блок Rosemount 306: mf — число вентилей, 0 — датчик стоит прямо на трубе; pc — давление в камере датчика
            mf: 0,
            iso: true,
            bleed: false,
            pc: 5e5,
            pv: 5e5,
            bias: 0,
            span: 1,
            sg: 1,
            low: null,
            u: 'bar',
            l: 0,
            h: 1e6,
            d: 0.3,
            fix: null,
            // dac — погрешность выходного каскада, trim — подстройка аналогового выхода
            dac: { z: 0, g: 1 },
            trim: { z: 0, g: 1 },
            // Передаточная функция выхода, уровни насыщения и аварии, расчётная переменная
            xf: 'lin',
            zeroed: false,
            sat: 'std',
            lim: { ...levels.std },
            sv: { p1: 0, s1: 0, p2: 1e6, s2: 100, u: '%', xf: 'lin' },
          }),
    };
  }
  const log = (a, t) => {
    a.events.unshift(t);
    a.events.length = Math.min(25, a.events.length);
  };
  // Что видит сенсор: давление трубы или камеры за входным вентилем
  const felt = (a) => (a.mf ? a.pc : a.p);
  function fit(a, n) {
    Object.assign(a, { mf: n, iso: true, bleed: false, pc: a.p });
  }
  // Обмен камеры с трубой и атмосферой. Дренажный винт на одновентильном блоке сбрасывает медленнее.
  function chamber(a, dt) {
    const k = a.iso ? 60 : 0,
      b = a.bleed ? (a.mf === 1 ? 4 : 12) : 0;
    if (!(k + b)) return;
    a.pc = approach(a.pc, (k * a.p) / (k + b), 1 / (k + b), dt);
    if (!k && a.pc < 1) a.pc = 0;
    if (!b && Math.abs(a.pc - a.p) < 1) a.pc = a.p;
  }
  const sensor = (a) => (felt(a) + (a.fault ? 25000 : 0)) * a.span,
    raw = (a) => sensor(a) * a.sg + a.bias,
    pct = (a) => (a.pv - a.l) / (a.h - a.l),
    // Корень для расхода: ниже 4 % выхода ноль, возврат выше 5 % (РЭ 00809-0100-4007, §2.5.4, рис. 2-4)
    share = (a) => (a.xf === 'sqrt' ? (a.zeroed ? 0 : Math.sqrt(Math.max(0, pct(a)))) : pct(a)),
    output = (a) => a.fix ?? clamp(4 + 16 * share(a), a.lim?.ls ?? 3.9, a.lim?.hs ?? 20.8),
    pos = (a) => (a.x - a.lo) / (a.hi - a.lo);
  const input = (a) => clamp((a.I - 0.004) / 0.016),
    target = (a) => (a.rev ? 1 - input(a) : input(a));
  // Подстройка сенсора: нижняя точка сдвигает характеристику, верхняя меняет наклон вокруг нижней
  function lowerTrim(a, ref) {
    a.bias += ref - raw(a);
    a.low = { x: sensor(a), y: ref };
  }
  function upperTrim(a, ref) {
    const low = a.low || { x: 0, y: a.bias },
      x = sensor(a);
    if (x - low.x < 1e4) return false;
    const g = (ref - low.y) / (x - low.x);
    if (!(g > 0.9 && g < 1.1)) return false;
    a.sg = g;
    a.bias = low.y - g * low.x;
    return true;
  }
  // Действительный ток на клеммах и подстройка ЦАП по эталонному миллиамперметру
  const amps = (a, x) => a.dac.z + a.dac.g * (a.trim.z + a.trim.g * x);
  function analogTrim(a, m4, m20) {
    const k = 16 / (m20 - m4);
    if (!(k > 0.9 && k < 1.1 && Math.abs(m4 - 4) < 1)) return false;
    // Новая команда y должна дать ток x: действительный ток линейно зависит от прежней команды
    const z = 4 - k * m4;
    a.trim = { z: a.trim.z + a.trim.g * z, g: a.trim.g * k };
    return true;
  }
  function complete(a, ok) {
    a.last = ok ? 'Success' : 'Failed';
    a.cal = null;
    a.hold = clamp(pos(a));
    a.integ = 0;
    log(a, 'Auto Calibration · ' + a.last);
  }
  function step(a, dt) {
    if (!a.i) {
      if (a.mf) chamber(a, dt);
      a.pv = approach(a.pv, raw(a), a.d, dt);
      if (a.xf === 'sqrt') {
        const y = Math.sqrt(Math.max(0, pct(a)));
        a.zeroed = y < (a.zeroed ? 0.05 : 0.04);
      }
      return;
    }
    let c = a.cal;
    if (c) {
      c.t += dt;
      c.total += dt;
      if (c.n < 2) {
        let stop = c.n === 0 ? a.x < 0.00001 : a.x > L - 0.00001;
        c.stable = stop ? c.stable + dt : 0;
        if (c.stable > 0.25) {
          if (!c.n) c.lo = a.x;
          else c.hi = a.x;
          c.n++;
          c.t = c.stable = 0;
        } else if (c.t > 4.5) {
          complete(a, false);
          c = null;
        }
      } else if (c.t > 1.8) {
        if (c.hi - c.lo > 0.98 * L) {
          a.lo = c.lo;
          a.hi = c.hi;
          complete(a, true);
        } else complete(a, false);
        c = null;
      }
    }
    a.sp = c ? [0, 1, 0.5][c.n] : a.service ? target(a) : a.hold;
    let error = a.sp - pos(a),
      want = eq(a.sp * L) / ps + 0.65 * error + a.integ;
    a.drive = c && c.n < 2 ? c.n : clamp(want);
    if (!c && want > 0 && want < 1) a.integ = clamp(a.integ + error * dt * 0.3, -0.18, 0.18);
    a.pa = approach(a.pa, ps * a.drive, 0.16, dt);
    if (a.fault) a.v = 0;
    else {
      a.v += (dt * (a.pa * A - pre - K * a.x - 14800 * a.v)) / 18;
      a.x += dt * a.v;
      if (a.x <= 0 || a.x >= L) {
        a.x = clamp(a.x, 0, L);
        a.v = 0;
      }
    }
    a.timer = a.service && Math.abs(a.sp - pos(a)) * 100 > a.threshold ? a.timer + dt : 0;
    let alarm =
      a.service && (a.alert ? Math.abs(a.sp - pos(a)) * 100 >= a.threshold - a.db : a.timer >= a.delay);
    if (alarm !== a.alert) {
      a.alert = alarm;
      log(a, (alarm ? '↑ ' : '↓ ') + 'Travel Deviation Alert · ' + (pos(a) * 100).toFixed(1) + ' %');
    }
  }

  // Scaled Variable: прямая или корень через две точки «давление — величина»
  function scaled(a) {
    const { p1, s1, p2, s2, xf } = a.sv,
      x = (a.pv - p1) / (p2 - p1);
    return s1 + (s2 - s1) * (xf === 'sqrt' ? Math.sqrt(Math.max(0, x)) : x);
  }

  function advance(a, seconds) {
    while (seconds > 1e-8) {
      const dt = Math.min(0.001, seconds);
      step(a, dt);
      seconds -= dt;
    }
  }
  return { init, levels, levelsBad, share, scaled, fit, felt, advance, sensor, lowerTrim, upperTrim, amps, analogTrim, raw, pct, output, pos, clamp, log, L, eq, ps };
})();
if (typeof module !== 'undefined') module.exports = HartModel;
