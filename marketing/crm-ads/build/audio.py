"""Sound effects and music for the ads, synthesised from scratch (no samples, so no licences).

Everything is 48 kHz stereo float arrays shaped (n, 2)."""
import numpy as np
from scipy import signal

SR = 48000
rng = np.random.default_rng(7)


def t_(d):
    return np.arange(int(d * SR)) / SR


def st(x, pan=0.0):
    """Mono -> stereo with constant-power pan (-1 left, +1 right)."""
    a = (pan + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1)


def env(n, a=0.005, r=None, d=None):
    """Attack then exponential decay (d = time constant) or linear release r."""
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    if d:
        e *= np.exp(-np.maximum(0, t - a) / d)
    if r:
        e *= np.clip((n / SR - t) / r, 0, 1)
    return e


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], btype="band", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, btype="high", fs=SR, output="sos"), x)


def sweep_filter(x, f0, f1, q=1.2, shape=None):
    """Time-varying state-variable band-pass, cutoff gliding f0 -> f1 (log)."""
    n = len(x)
    p = np.linspace(0, 1, n) if shape is None else shape
    fc = f0 * (f1 / f0) ** p
    g = 2 * np.sin(np.pi * np.minimum(fc, SR / 6) / SR)
    lo = bd = 0.0
    out = np.empty(n)
    damp = 1 / q
    for i in range(n):
        hi_ = x[i] - lo - damp * bd
        bd += g[i] * hi_
        lo += g[i] * bd
        out[i] = bd
    return out


def bell(f, d=0.6, partials=((1, 1), (2.76, 0.35), (5.4, 0.12), (8.93, 0.05))):
    t = t_(d * 4)
    y = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / (d / (1 + m * 0.4))) for m, a in partials)
    return y * env(len(t), a=0.002)


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


# ---------------------------------------------------------------- effects
def whoosh(d=0.75, f0=300, f1=4000, pan=(-0.6, 0.6)):
    n = int(d * SR)
    x = rng.standard_normal(n)
    sh = np.sin(np.linspace(0, np.pi, n)) ** 2
    y = sweep_filter(x, f0, f1, q=1.5, shape=np.linspace(0, 1, n) ** 0.8) * sh
    y = norm(y, 0.8)
    pans = np.linspace(pan[0], pan[1], n)
    a = (pans + 1) * np.pi / 4
    return np.stack([y * np.cos(a), y * np.sin(a)], 1)


def swoosh():  # short, for messages flying out
    return whoosh(0.35, 800, 6000, (0.0, 0.7)) * 0.8


def riser(d=1.6):
    n = int(d * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    y = sweep_filter(x, 200, 7000, q=2.5, shape=(t / d) ** 2) * (t / d) ** 2
    tone = np.sin(2 * np.pi * (220 * t + 330 * t ** 2 / d)) * (t / d) ** 3 * 0.25
    return st(norm(y, 0.6) + tone)


def hit():  # logo / big reveal
    t = t_(1.6)
    f = 55 + 90 * np.exp(-t * 18)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.45)
    noise = lp(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.25) * 0.5
    shimmer = sum(bell(fq, 0.5)[: len(t)] for fq in (1046, 1318, 1568)) * 0.12
    y = np.tanh((sub + noise) * 1.4) + shimmer
    out = st(norm(y, 0.9))
    out[:, 1] = np.roll(out[:, 1], 240)
    return out


def pop(f0=900, f1=260, d=0.09, pan=0.0):
    t = t_(d)
    f = f1 + (f0 - f1) * np.exp(-t * 60)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.001, d=d / 3)
    y += hp(rng.standard_normal(len(t)), 3000) * env(len(t), 0.0005, d=0.004) * 0.3
    return st(norm(y, 0.7), pan)


def tap():
    t = t_(0.06)
    y = np.sin(2 * np.pi * 2400 * t) * env(len(t), 0.0005, d=0.008)
    y += hp(rng.standard_normal(len(t)), 2000) * env(len(t), 0.0003, d=0.003) * 0.6
    return st(norm(y, 0.55))


def click():
    return tap() * 0.8


def ding():
    a = bell(1568, 0.45)
    b = bell(2093, 0.6)
    y = np.zeros(len(b) + 5300)
    y[: len(a)] += a
    y[5300:5300 + len(b)] += b
    return st(norm(y, 0.6))


def chime():  # success
    notes = [1046.5, 1318.5, 1568, 2093]
    y = np.zeros(int(2.6 * SR))
    for i, f in enumerate(notes):
        b = bell(f, 0.55)
        s = int(i * 0.075 * SR)
        y[s:s + len(b)] += b[: len(y) - s]
    out = st(norm(y, 0.6))
    out[:, 0] = np.roll(out[:, 0], 400)
    return out


def coin():
    y = np.zeros(int(1.2 * SR))
    for i, f in enumerate([2637, 3951, 2637 * 1.5]):
        b = bell(f, 0.25, ((1, 1), (2.4, 0.4), (3.9, 0.2)))
        s = int(i * 0.06 * SR)
        y[s:s + len(b)] += b[: len(y) - s]
    return st(norm(y, 0.55), 0.2)


def buzz():
    n = int(0.95 * SR)
    t = np.arange(n) / SR
    car = np.tanh(np.sin(2 * np.pi * 165 * t) * 3) * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t))
    gate = ((t < 0.36) | ((t > 0.5) & (t < 0.86))).astype(float)
    gate = np.convolve(gate, np.ones(240) / 240, "same")
    return st(norm(lp(car, 900) * gate, 0.6))


def tick(pan=0.0):
    t = t_(0.03)
    y = np.sin(2 * np.pi * 3800 * t) * env(len(t), 0.0003, d=0.003) + np.sin(2 * np.pi * 1300 * t) * env(len(t), 0.0003, d=0.006) * 0.6
    return st(norm(y, 0.4), pan)


def bonk():  # "nope" / cold lead
    t = t_(0.6)
    f = 70 + 170 * np.exp(-t * 9)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.002, d=0.16)
    y += lp(rng.standard_normal(len(t)), 600) * env(len(t), 0.001, d=0.04) * 0.4
    return st(norm(np.tanh(y * 1.5), 0.8))


def stamp():
    t = t_(0.5)
    y = np.sin(2 * np.pi * 85 * t) * env(len(t), 0.001, d=0.09)
    y += lp(rng.standard_normal(len(t)), 1800) * env(len(t), 0.0005, d=0.03) * 0.9
    return st(norm(np.tanh(y * 2), 0.85))


def sparkle(d=0.9):
    y = np.zeros((int((d + 0.6) * SR), 2))
    for _ in range(10):
        f = rng.uniform(2800, 6500)
        b = st(bell(f, 0.12, ((1, 1), (2.1, 0.3))) * 0.35, rng.uniform(-0.8, 0.8))
        s = int(rng.uniform(0, d) * SR)
        e = min(len(y), s + len(b))
        y[s:e] += b[: e - s]
    return y


def typing(d=1.2, rate=11):
    y = np.zeros((int((d + 0.1) * SR), 2))
    tt = 0.0
    while tt < d:
        k = tap() * rng.uniform(0.35, 0.7)
        k = k * 0.7 + np.roll(k, 30) * 0.3
        s = int(tt * SR)
        e = min(len(y), s + len(k))
        y[s:e] += k[: e - s] * np.array([rng.uniform(0.7, 1), rng.uniform(0.7, 1)])
        tt += rng.uniform(0.5, 1.5) / rate
    return y


def ticks(n=8, gap=0.18):
    y = np.zeros((int((n * gap + 0.1) * SR), 2))
    for i in range(int(n)):
        k = tick(0.3 if i % 2 else -0.3)
        s = int(i * gap * SR)
        y[s:s + len(k)] += k
    return y


def pops(n=4, gap=0.12, f=700):
    y = np.zeros((int((n * gap + 0.2) * SR), 2))
    for i in range(int(n)):
        k = pop(f + i * 120, 250 + i * 40, pan=-0.5 + i / max(1, n - 1))
        s = int(i * gap * SR)
        y[s:s + len(k)] += k * 0.8
    return y


SFX = dict(whoosh=whoosh, swoosh=swoosh, riser=riser, hit=hit, pop=pop, tap=tap, click=click, ding=ding,
           chime=chime, coin=coin, buzz=buzz, tick=tick, bonk=bonk, stamp=stamp, sparkle=sparkle,
           typing=typing, ticks=ticks, pops=pops)


def reverb(x, size=0.9, mix=0.18):
    n = int(size * SR)
    ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR / (size / 4))[:, None]
    ir[:, 0] = lp(ir[:, 0], 6000)
    ir[:, 1] = lp(ir[:, 1], 6000)
    wet = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1)
    wet = wet / (np.max(np.abs(wet)) or 1) * (np.max(np.abs(x)) or 1)
    return x * (1 - mix) + wet * mix


# ---------------------------------------------------------------- music
def mtof(m):
    return 440 * 2 ** ((m - 69) / 12)


QUAL = {"maj": (0, 4, 7), "maj7": (0, 4, 7, 11), "m": (0, 3, 7), "m7": (0, 3, 7, 10), "sus": (0, 5, 7), "add9": (0, 4, 7, 14)}


def music(total, bpm=104, key=60, drop=4.0, prog=None, intro="soft", seed=1):
    """A light, optimistic bed: pad + bass + pluck arp + drums, groove kicks in at `drop` seconds.
    intro='tense' makes the part before the drop a dark, ticking minor pad."""
    r = np.random.default_rng(seed)
    prog = prog or [(0, "maj7"), (7, "add9"), (9, "m7"), (5, "maj7")]  # I V vi IV
    beat = 60 / bpm
    bar = beat * 4
    n = int((total + 1.5) * SR)
    out = np.zeros((n, 2))
    t_all = np.arange(n) / SR

    def add(sig, at, gain=1.0):
        s = int(at * SR)
        if s >= n:
            return
        e = min(n, s + len(sig))
        out[s:e] += sig[: e - s] * gain

    def saw(f, d, det=0.0):
        t = t_(d)
        ph = (f * (1 + det) * t) % 1
        return 2 * ph - 1

    # chord for a time
    def chord_at(tm):
        return prog[int((tm - drop) // (bar * 2)) % len(prog)] if tm >= drop else ((9, "m7") if intro == "tense" else prog[0])

    # Pad: one chord every 2 bars (intro holds one chord)
    tm = 0.0
    while tm < total + 1:
        cr, q = chord_at(tm)
        d = bar * 2 if tm >= drop else min(bar * 2, max(0.5, drop - tm)) if drop > 0 else bar * 2
        tones = [key - 12 + cr + i for i in QUAL[q]]
        sig = np.zeros((int((d + 0.8) * SR), 2))
        for k, m in enumerate(tones):
            f = mtof(m)
            for c, det in ((0, -0.004), (1, 0.004)):
                sig[:, c] += saw(f, d + 0.8, det) * 0.18 + np.sin(2 * np.pi * f * t_(d + 0.8)) * 0.12
        cut = 900 if (tm < drop and intro == "tense") else 1700
        for c in (0, 1):
            sig[:, c] = lp(sig[:, c], cut)
        e = env(len(sig), a=0.35, r=0.9)
        add(sig * e[:, None], tm, 0.55)
        tm += d

    # Before the drop: tense intro gets a heartbeat + clock tick; soft intro gets a gentle arp
    if drop > 0:
        k = 0
        while k * beat < drop - 0.05:
            tm = k * beat
            if intro == "tense":
                add(tick(0.25 if k % 2 else -0.25) * 0.5, tm)
                if k % 4 == 0:
                    tt = t_(0.35)
                    hb = np.sin(2 * np.pi * (48 + 40 * np.exp(-tt * 30)) * tt) * np.exp(-tt / 0.12)
                    add(st(hb * 0.7), tm)
                    add(st(hb * 0.45), tm + beat * 0.45)
            k += 1

    # Groove after the drop
    nb = int((total - drop) / beat) + 2
    for b in range(nb):
        tm = drop + b * beat
        if tm > total - 0.6:
            break
        pos = b % 4
        cr, q = chord_at(tm + 1e-6)
        # kick
        if pos in (0, 2):
            tt = t_(0.4)
            kk = np.sin(2 * np.pi * np.cumsum(45 + 110 * np.exp(-tt * 35)) / SR) * np.exp(-tt / 0.16)
            add(st(np.tanh(kk * 1.6)), tm, 0.55)
        if pos == 1 and b % 8 == 5:
            tt = t_(0.4)
            kk = np.sin(2 * np.pi * np.cumsum(45 + 110 * np.exp(-tt * 35)) / SR) * np.exp(-tt / 0.16)
            add(st(np.tanh(kk * 1.6)), tm + beat / 2, 0.4)
        # clap on 2 and 4
        if pos in (1, 3):
            tt = t_(0.25)
            nz = bp(r.standard_normal(len(tt)), 900, 5000) * np.exp(-tt / 0.06)
            cl = st(nz * 0.5, 0.0) + st(np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.03) * 0.3)
            add(cl, tm, 0.32)
        # hats on 8ths, open hat on the off-beat of 4
        for h in (0, 0.5):
            tt = t_(0.08 if not (pos == 3 and h) else 0.25)
            hh = hp(r.standard_normal(len(tt)), 7500) * np.exp(-tt / (0.018 if len(tt) < 5000 else 0.08))
            add(st(hh, 0.35 if h else -0.25), tm + h * beat, 0.11 if h else 0.07)
        # bass: root, syncopated
        root = mtof(key - 24 + cr)
        for off, ln in ((0, 0.45), (0.75, 0.2), (1.5, 0.4)) if pos in (0, 2) else ():
            tt = t_(ln * beat * 2)
            bs = np.sin(2 * np.pi * root * tt) + 0.3 * np.sin(4 * np.pi * root * tt)
            add(st(bs * env(len(tt), 0.01, d=ln * beat)), tm + off * beat, 0.34)
        # pluck arp on 8ths
        tones = [key + 12 + cr + i for i in QUAL[q]]
        for h in (0, 0.5):
            m = tones[(b * 2 + int(h * 2)) % len(tones)]
            tt = t_(0.5)
            tri = 2 * np.abs(2 * ((mtof(m) * tt) % 1) - 1) - 1
            pl = lp(tri, 3500) * np.exp(-tt / 0.13)
            pan = -0.4 if (b * 2 + int(h * 2)) % 2 else 0.4
            add(st(pl, pan), tm + h * beat, 0.1)
            add(st(pl, -pan), tm + h * beat + beat * 0.75, 0.04)  # echo

    # Ending: last chord rings, fade
    out = reverb(out, 1.4, 0.16)
    fade = np.clip((total - t_all) / 2.2, 0, 1) ** 1.5
    out *= fade[:, None]
    fin = np.clip(t_all / 0.6, 0, 1)
    out *= fin[:, None]
    return np.tanh(out[: int(total * SR)] * 0.9)


def place(track, sig, at, gain=1.0):
    s = int(at * SR)
    if s >= len(track):
        return
    e = min(len(track), s + len(sig))
    track[s:e] += sig[: e - s] * gain
