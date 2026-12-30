"""Музыка ролика: 15 с, 120 ударов в минуту, такт 2 с. Собирается из синусов и шума, чужих записей нет.
Такты: Am · F · C · G (шестерня, почти пусто) · Am · F · G · C (кран открыт)."""
import numpy as np
SR = 48000; N = SR * 15; t = np.arange(N) / SR
CH = [(45, (57, 60, 64, 71)), (41, (57, 60, 65, 67)), (48, (55, 60, 64, 67)), (43, (55, 59, 62, 69)), (45, (57, 60, 64, 71)), (41, (57, 60, 65, 69)), (43, (59, 62, 67, 69)), (36, (55, 60, 64, 74))]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
ramp = lambda a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def noise(n, lo, hi, seed):
    F = np.fft.rfft(np.random.default_rng(seed).standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    y = np.fft.irfft(F / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4), n); return y / np.abs(y).max()
def make():
    pad, bass, arp, drum = (np.zeros((N, 2)) for _ in range(4))
    def put(bus, at, y, pan=0., vol=1.):
        i = int(round(at * SR)); y = y[:max(0, N - i)]
        bus[i:i + len(y), 0] += y * vol * np.sqrt((1 - pan) / 2); bus[i:i + len(y), 1] += y * vol * np.sqrt((1 + pan) / 2)
    # Мягкий пэд: расстроенные пилы, фильтр раскрывается к разборке и к финалу
    cut = 500 + 700 * ramp(1, 4) - 650 * ramp(5, 6) + 1500 * ramp(7.4, 9) + 1300 * ramp(12, 14)
    for b, (_, notes) in enumerate(CH):
        a, z = max(0, int((b * 2 - .12) * SR)), min(N, int((b * 2 + 2.25) * SR)); k = t[a:z]; q = np.minimum(1, (k - k[0]) / .22) * (np.minimum(1, np.maximum(0, k[-1] - k) / .25) if b < 7 else 1)
        for j, m in enumerate(notes):
            for d, pn in ((-.0035, -.75), (.0032, .75)):
                f = hz(m) * (1 + d); y = sum(np.sin(2 * np.pi * f * h * k + h * j) / h / (1 + (f * h / cut[a:z]) ** 4) for h in range(1, 15))
                put(pad, a / SR, y * q, pn, .040)
    # Бас: восьмые, на шестерне одна долгая нота
    for b, (r, _) in enumerate(CH):
        for i in ([0] if b in (0, 3, 7) else range(8)):
            L = 1.9 if b in (0, 3) else 1. if b == 7 else .23; k = np.arange(int(L * SR)) / SR; f = hz(r)
            y = np.tanh(1.6 * (np.sin(2 * np.pi * f * k) + .35 * np.sin(4 * np.pi * f * k) + .12 * np.sin(6 * np.pi * f * k))) * np.minimum(1, k / .006) * np.minimum(1, (L - k) / .05) * np.exp(-k * (.6 if L > .5 else 3))
            put(bass, b * 2 + i * .25, y, 0, .17 if i % 4 == 0 else .125)
    # Перебор шестнадцатыми с эхом
    for b, (_, notes) in enumerate(CH):
        order = [0, 2, 1, 3, 2, 0, 3, 1]
        for i in range(16):
            at = b * 2 + i * .125
            if b == 0 and i < 8 or b == 3 and i % 4 or b == 7 and i > 8: continue
            m = notes[order[i % 8]] + 12 * (1 + (i % 16 in (6, 14))); k = np.arange(int(.5 * SR)) / SR; f = hz(m); br = .5 + .5 * (b >= 4)
            y = (np.sin(2 * np.pi * f * k) + .5 * br * np.sin(4 * np.pi * f * k) * np.exp(-k * 9) + .25 * br * np.sin(6.01 * np.pi * f * k) * np.exp(-k * 18)) * np.exp(-k * 7.5) * np.minimum(1, k / .003)
            for e, (dt, g) in enumerate(((0, 1), (.375, .38), (.75, .16))): put(arp, at + dt, y, (.45 if i % 2 else -.45) * (-1) ** e, .058 * g * (.7 + .3 * (i % 4 == 0)))
    # Ритм: бочка с такта 2, на шестерне молчит, с 8-й секунды полный
    kick, duck = np.arange(int(.4 * SR)) / SR, np.ones(N); body = np.sin(2 * np.pi * (47 * kick + 70 / 38 * (1 - np.exp(-kick * 38)))) * np.exp(-kick * 9) + .15 * noise(len(kick), 1500, 6000, 1) * np.exp(-kick * 220)
    hits = [2, 3, 4, 5] + list(np.arange(8, 13.9, .5)) + [14.]
    for h in hits: put(drum, h, body, 0, .34); i = int(h * SR); n = int(.24 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], .45 + .55 * np.linspace(0, 1, len(duck[i:i + n])) ** 1.5)
    k = np.arange(int(.25 * SR)) / SR; clap = noise(len(k), 900, 6500, 2) * np.exp(-k * 24)
    for h in np.arange(8.5, 13.9, 1): put(drum, h, clap, .1, .13)
    for i, h in enumerate(np.arange(8, 14, .125)): put(drum, h, noise(2400, 7000, 15000, 3 + i % 5) * np.exp(-np.arange(2400) / 520), .35 if i % 2 else -.35, .055 if i % 4 == 2 else .028)
    for i, h in enumerate(np.arange(13, 14, .125)): put(drum, h, clap[:6000], 0, .03 + .012 * i)
    # Нарастания перед сменой сцены и удары на ней
    for a, z, g in ((.4, 2, .07), (6.6, 8, .13), (12.2, 14, .13)):
        n = int((z - a) * SR); u = np.linspace(0, 1, n); put(drum, a, (noise(n, 600, 3000, 11) * (1 - u) + noise(n, 3000, 11000, 12) * u) * u ** 2.2, 0, g)
    for h, g in ((2, .5), (8, 1), (14, 1.15)):
        k = np.arange(int(1.6 * SR)) / SR; put(drum, h, np.sin(2 * np.pi * (36 * k + 1.6 * (1 - np.exp(-k * 14)))) * np.exp(-k * 2.6), 0, .3 * g)
        for s, pn in ((21, -.8), (22, .8)): put(drum, h, noise(len(k), 3500, 12000, s) * np.exp(-k * 3.4), pn, .075 * g)
    y = pad * duck[:, None] + bass * duck[:, None] + arp * (.6 + .4 * duck[:, None])
    n = int(2.2 * SR); k = np.arange(n) / SR; wet = np.zeros_like(y); send = pad * .5 + arp + drum * .12
    for c in (0, 1):
        ir = np.random.default_rng(60 + c).standard_normal(n) * np.exp(-k / .5); ir /= np.sqrt((ir ** 2).sum()); L = N + n; wet[:, c] = np.fft.irfft(np.fft.rfft(send[:, c], L) * np.fft.rfft(ir, L), L)[:N]
    y = y + drum + wet * .38; y = np.tanh(y * 1.5); return y / np.abs(y).max()
