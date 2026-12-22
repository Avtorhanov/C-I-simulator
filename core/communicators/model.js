/*
Mobile adaptation of the supplied lab template. SI plant, mm drawings converted to m.
3051T envelope 0.189 x 0.104 x 0.126 m (00809-0100-4051 AA, p.105).
DVC6200 cover width 0.1481 m (D103543X012 fig 1). The linked single-acting
bench actuator (D=0.20 m effective, 0.038 m stroke) and pipeline are illustrative.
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
        : { p: 5e5, pv: 5e5, bias: 0, u: 'bar', l: 0, h: 1e6, d: 0.3, fix: null }),
    };
  }
  const log = (a, t) => {
    a.events.unshift(t);
    a.events.length = Math.min(25, a.events.length);
  };
  const raw = (a) => a.p + (a.fault ? 25000 : 0) + a.bias,
    pct = (a) => (a.pv - a.l) / (a.h - a.l),
    output = (a) => a.fix ?? clamp(4 + 16 * pct(a), 3.9, 20.8),
    pos = (a) => (a.x - a.lo) / (a.hi - a.lo);
  const input = (a) => clamp((a.I - 0.004) / 0.016),
    target = (a) => (a.rev ? 1 - input(a) : input(a));
  function complete(a, ok) {
    a.last = ok ? 'Success' : 'Failed';
    a.cal = null;
    a.hold = clamp(pos(a));
    a.integ = 0;
    log(a, 'Auto Calibration · ' + a.last);
  }
  function step(a, dt) {
    if (!a.i) {
      a.pv = approach(a.pv, raw(a), a.d, dt);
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

  function advance(a, seconds) {
    while (seconds > 1e-8) {
      const dt = Math.min(0.001, seconds);
      step(a, dt);
      seconds -= dt;
    }
  }
  return { init, advance, raw, pct, output, pos, clamp, log, L, eq, ps };
})();
if (typeof module !== 'undefined') module.exports = HartModel;
