"""Звук ролика: python3 sound.py track.json sound.wav [music.wav — музыка отдельно]. Всё собирается из шума и синусов, файлов нет.
Шестерня слышна по зубьям: каждый проход зуба — щелчок, громкость растёт с приближением камеры."""
import json, sys, wave
import numpy as np
from music import make
SR = 48000
tr = json.load(open(sys.argv[1])); rows = np.array(tr['rows']); S = tr['steps']; TRIM = set(tr['trim'])
N = SR * 15; t = np.arange(N) / SR; rng = np.random.default_rng(3)
T = rows[:, 0]; col = lambda i: np.interp(t, T, rows[:, i])
x, gear, dgear, dball, turn, dist, air = [col(i) for i in range(1, 8)]
out = np.zeros((N, 2))

def band(n, lo, hi, seed=0):
    """Шум в полосе lo…hi, Гц, с мягкими краями."""
    r = np.random.default_rng(seed).standard_normal(n); F = np.fft.rfft(r); f = np.fft.rfftfreq(n, 1 / SR)
    F *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6); y = np.fft.irfft(F, n); return y / np.abs(y).max()
def put(at, y, pan=0., vol=1.):
    i = int(at * SR)
    if i < 0 or i >= N: return
    y = y[:N - i]; out[i:i + len(y), 0] += y * vol * np.sqrt((1 - pan) / 2); out[i:i + len(y), 1] += y * vol * np.sqrt((1 + pan) / 2)
def add(y, pan=0., vol=1.):
    out[:, 0] += y * vol * np.sqrt((1 - pan) / 2); out[:, 1] += y * vol * np.sqrt((1 + pan) / 2)
def ping(freqs, decay, n=.5, hit=.004, seed=1):
    """Удар по металлу: негармонические призвуки и короткий шум."""
    k = np.arange(int(n * SR)) / SR
    y = sum(a * np.sin(2 * np.pi * f * k + i) * np.exp(-k / (decay * (freqs[0][0] / f) ** .5)) for i, (f, a) in enumerate(freqs))
    y += .8 * np.random.default_rng(seed).standard_normal(len(k)) * np.exp(-k / hit); y *= np.minimum(1, k / .0006); return y / np.abs(y).max()
smooth = lambda a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))

# Полёт камеры: шорох по скорости виража и наезда
speed = np.abs(turn) * .55 + np.abs(np.gradient(dist, 1 / SR)) * .35; speed = np.convolve(speed, np.ones(2400) / 2400, 'same')
w = np.clip(speed / 1.4, 0, 1) ** 1.5; pan = np.clip(turn / 2.5, -.8, .8); wh = band(N, 180, 900, 5) * w * .5 + band(N, 900, 3200, 6) * w ** 2 * .22
out[:, 0] += wh * .34 * np.sqrt((1 - pan) / 2); out[:, 1] += wh * .34 * np.sqrt((1 + pan) / 2)

# Среда: шум трубы, у крана громче; при закрытии сужается и свистит
near = np.clip(1.5 / dball, .25, 1.4); gate = (t < 9) * np.clip(x * 2.2, 0, 1) + (t >= 9) * np.clip(x * 2.2, 0, 1)
add(band(N, 220, 1100, 8) * gate * near, -.15, .13); add(band(N, 1800, 5200, 9) * gate * near * (1 - x * .75), .15, .10)

# Шестерня: 18 зубьев, каждая рейка щёлкает со своей стороны. Громкость — по расстоянию до камеры.
loud = np.clip((1.35 / np.maximum(dgear, .5)) ** 1.6, .03, 2.6); v = np.convolve(np.abs(np.gradient(gear, 1 / SR)), np.ones(960) / 960, 'same')
teeth = gear * 18 / (2 * np.pi) * 2                    # вход и выход зуба
for off, pn in ((0., -.45), (.5, .45)):
    q = np.floor(teeth + off); hits = np.nonzero(np.diff(q))[0]
    for j, i in enumerate(hits):
        f = 640 * (1 + .09 * np.sin(j * 2.1 + off * 5)); g = loud[i] * min(1, .45 + v[i] / 2)
        put(i / SR, ping([(f, 1), (f * 2.32, .7), (f * 3.87, .5), (f * 5.9, .3)], .045, .3, .003, j), pn, .15 * g); put(i / SR, ping([(118, 1), (203, .5)], .06, .3, .006, j), pn * .5, .13 * g)
grind = band(N, 300, 1500, 11) * (.55 + .45 * np.sign(np.sin(2 * np.pi * teeth * 4))); r = np.clip(v / 2.2, 0, 1)
add(np.convolve(grind, np.ones(24) / 24, 'same') * r * loud, 0, .11); add(np.sin(2 * np.pi * np.cumsum(70 + 60 * r) / SR) * r * loud, 0, .07)

# Разборка и сборка: винты трещат, детали уходят со свистом и садятся с ударом
side = lambda k: -.5 if k.endswith('L') or k in ('tail', 'closure', 'seat', 'ball', 'flange', 'closeBolts', 'fr', 'tap', 'booster') else .5 if k.endswith('R') or k in ('pos', 'sovR', 'tubes') else 0
for j, (k, (a, b, c, d)) in enumerate(S.items()):
    p = side(k); screw = 'olts' in k or k in ('nuts', 'flange'); m = 1.1 if k in TRIM else 1.6
    if screw:
        for s0, s1 in ((a, a + (b - a) * .7), (c + (d - c) * .3, d)):
            for z in np.arange(s0, s1, .034): put(z, ping([(2300 + 170 * (j % 4), 1), (3900, .6)], .010, .06, .002, int(z * 1e3)), p, .034 * m)
        put(d, ping([(900, 1), (2150, .6)], .03, .2), p, .07 * m)
    else:
        n = int((b - a) * SR); e = np.sin(np.linspace(0, np.pi, n)) ** 2; put(a, band(n, 500, 2400, j) * e, p, .06 * m)
        n = int((d - c) * SR); e = np.linspace(0, 1, n) ** 3 * np.minimum(1, np.linspace(40, 0, n)); put(c, band(n, 500, 2400, j + 50) * e, p, .06 * m)
        put(a, ping([(520 + 60 * (j % 5), 1), (1330, .5), (2900, .3)], .05, .3, .004, j), p, .07 * m)
        big = k in ('act', 'capL', 'capR', 'tail', 'closure', 'ball', 'panel'); f = 92 if big else 240 + 40 * (j % 4)
        put(d, ping([(f, 1), (f * 2.7, .6), (f * 6.1, .35), (f * 11, .2)], .11 if big else .05, .5, .006, j), p, (.26 if big else .12) * m)

# Рентген и разрез: тонкий звон вслед за плоскостью
for a, b, f0, f1, vol in ((1.3, 2.75, 500, 1500, .022), (3.35, 4.5, 1500, 620, .02), (7.35, 8.2, 620, 1300, .014), (13.85, 14.7, 500, 1500, .02)):
    n = int((b - a) * SR); u = np.linspace(0, 1, n); ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** u) / SR; e = np.sin(np.pi * u) ** .7
    put(a, (np.sin(ph) + .5 * np.sin(ph * 1.505)) * e, 0, vol); put(a, band(n, 3500, 9000, int(a * 9)) * e, 0, vol * 1.6)

# Воздух: сброс при закрытии, подача при подключении; щелчок соленоида
hiss = band(N, 2600, 8000, 21); add(hiss * smooth(5.45, 5.6) * (1 - smooth(6.2, 7.1)), .2, .045); add(hiss * smooth(13.62, 13.7) * (1 - smooth(13.95, 14.75)), -.2, .085)
put(13.62, ping([(1500, 1), (3100, .5)], .012, .1), .1, .16); put(7.3, ping([(105, 1), (260, .6), (690, .3)], .12, .6), 0, .3); put(14.6, ping([(105, 1), (260, .6), (690, .3)], .12, .6), 0, .26)

# Небольшое помещение, выравнивание, края
n = int(.9 * SR); k = np.arange(n) / SR; wet = np.zeros_like(out)
for c in (0, 1):
    ir = np.random.default_rng(40 + c).standard_normal(n) * np.exp(-k / .19); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); L = N + n
    wet[:, c] = np.fft.irfft(np.fft.rfft(out[:, c], L) * np.fft.rfft(ir, L), L)[:N]
fx = np.tanh((out + wet * .22) * 3.2); fx /= np.abs(fx).max(); ends = (np.minimum(1, t / .12) * np.minimum(1, (15 - t) / .45))[:, None]
# Музыка уступает звукам прибора: на шестерне заметно, на разборке немного.
env = np.convolve(np.abs(fx).max(1), np.ones(4800) / 4800, 'same'); music = make(); level = 1 - .55 * np.clip(env / .30, 0, 1)
y = np.tanh((fx * .80 + music * .62 * level[:, None]) * 1.15); y *= .70 / np.abs(y).max() * ends
def save(name, y):
    with wave.open(name, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((y * 32767).astype('<i2').tobytes())
save(sys.argv[2], y)
if len(sys.argv) > 3: save(sys.argv[3], music * .8 * ends)
def rms(a, b): return round(20 * np.log10(np.sqrt((y[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9), 1)
print('Звук, дБ:', {f'{a}–{b}': rms(a, b) for a, b in ((0, 1.2), (3.5, 5.4), (5.6, 7.2), (8, 10), (11, 12.7), (13, 14.8))}, 'щелчков зубьев:', sum(len(np.nonzero(np.diff(np.floor(teeth + o)))[0]) for o in (0, .5)))
