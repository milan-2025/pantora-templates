"""Music, sound effects and the final mix for one ad. Everything is synthesised here,
so there is nothing to license.

  python3 audio.py <outDir> <meta.json>

Reads outDir/timeline.json (scene timings), outDir/cues.json (sound-effect cues from the
page) and outDir/vo-*.wav (voice-over). Writes the stems music.wav and sfx.wav and the mixes
mix-full-<lang>.wav (music + effects + voice), mix-novo.wav (music + effects), mix-music.wav.
"""
import json, os, sys, math
import numpy as np
from scipy import signal
import soundfile as sf

SR = 44100
rng = np.random.default_rng(7)

# ----------------------------------------------------------------- helpers
def t_(d): return np.arange(int(d * SR)) / SR
def env_ad(n, a=0.005, d=0.3, curve=1.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d) ** curve
    return e
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def place(buf, x, at, gain=1.0, pan=0.0):
    """mix mono or stereo x into stereo buf at time `at` seconds"""
    i = int(round(at * SR))
    if i >= buf.shape[0] or i + len(x) <= 0: return
    if x.ndim == 1:
        l, r = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
        x = np.stack([x * l * 1.414, x * r * 1.414], 1)
    j0 = max(0, -i); i = max(0, i)
    n = min(len(x) - j0, buf.shape[0] - i)
    buf[i:i + n] += x[j0:j0 + n] * gain
def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], btype='band', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def lp(x, f, order=2):
    sos = signal.butter(order, f, btype='low', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def hp(x, f, order=2):
    sos = signal.butter(order, f, btype='high', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def noise(d): return rng.standard_normal(int(d * SR))
def sweep_filter(x, f0, f1, q=2.0, shape='lin'):
    """time-varying state-variable band-pass (for whooshes)"""
    n = len(x); out = np.empty(n)
    fs = np.linspace(f0, f1, n) if shape == 'lin' else np.geomspace(f0, f1, n)
    low = band = 0.0; damp = 1.0 / q
    for i in range(n):
        f = 2 * math.sin(math.pi * min(fs[i], SR / 6) / SR)
        low += f * band; high = x[i] - low - damp * band; band += f * high
        out[i] = band
    return out

_IR = None
def reverb(x, wet=0.25, size=1.8):
    global _IR
    if _IR is None:
        n = int(size * SR); t = np.arange(n) / SR
        irl = rng.standard_normal(n) * np.exp(-t / (size / 5.5)); irr = rng.standard_normal(n) * np.exp(-t / (size / 5.5))
        irl, irr = lp(irl, 6000), lp(irr, 6000)
        irl[:int(0.012 * SR)] = 0; irr[:int(0.017 * SR)] = 0
        _IR = np.stack([irl, irr], 1) / np.sqrt(np.sum(irl ** 2))
    if x.ndim == 1: x = np.stack([x, x], 1)
    y = np.stack([signal.fftconvolve(x[:, c], _IR[:, c])[:len(x)] for c in range(2)], 1)
    return x * (1 - wet) + y * wet * 0.6

# ----------------------------------------------------------------- instruments
def pad_note(f, d, bright=0.5, det=0.004):
    n = int(d * SR); t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for h in range(1, 10):
        a = (1 / h) * (bright ** (h - 1) if h > 1 else 1)
        if f * h > 9000: break
        for c, dt in ((0, 1 - det), (1, 1 + det)):
            out[:, c] += a * np.sin(2 * np.pi * f * h * dt * t + h * c)
    att, rel = min(0.9, d / 3), min(1.2, d / 3)
    e = np.minimum(1, t / att) * np.minimum(1, (d - t) / rel).clip(0)
    return out * e[:, None] * 0.08

def ks_pluck(f, d=1.6, bright=0.6, decay=0.996):
    """Karplus-Strong string (santoor / harp colour)"""
    n = int(d * SR); N = max(2, int(round(SR / f)))
    exc = rng.uniform(-1, 1, N); exc = lp(exc, 1500 + 6000 * bright, 1)
    x = np.zeros(n); x[:N] = exc
    a = np.zeros(N + 2); a[0] = 1; a[N] = -decay * 0.5; a[N + 1] = -decay * 0.5
    y = signal.lfilter([1], a, x)
    y *= np.minimum(1, (n - np.arange(n)) / (0.05 * SR))
    return y / (np.max(np.abs(y)) + 1e-9) * 0.5

def fm_bell(f, d=2.0, ratio=3.5, index=2.5, decay=0.7):
    t = t_(d)
    mod = index * np.exp(-t / (decay * 0.5)) * np.sin(2 * np.pi * f * ratio * t)
    return np.sin(2 * np.pi * f * t + mod) * np.exp(-t / decay) * np.minimum(1, t / 0.002)

def bass_note(f, d=0.5):
    t = t_(d)
    y = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    return np.tanh(1.5 * y) * np.minimum(1, t / 0.006) * np.exp(-t / (d * 0.7)) * 0.45

def kick(d=0.45):
    t = t_(d); f = 48 + 90 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t / 0.16) + 0.15 * lp(noise(d), 3000) * np.exp(-t / 0.006)) * 0.9

def dhol_low(d=0.5):  # "dha": tuned membrane with a downward bend
    t = t_(d); f = 92 + 70 * np.exp(-t / 0.05)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t / 0.22) + 0.25 * bp(noise(d), 200, 1200) * np.exp(-t / 0.02)) * 0.7

def dhol_high(d=0.25):  # "na/ta": bright slap with a ring
    t = t_(d)
    ring = np.sin(2 * np.pi * 520 * t) * 0.6 + np.sin(2 * np.pi * 1210 * t) * 0.3
    return (ring * np.exp(-t / 0.06) + 0.6 * bp(noise(d), 1800, 6000) * np.exp(-t / 0.012)) * 0.32

def shaker(d=0.08):
    t = t_(d); return hp(noise(d), 6000) * np.exp(-t / 0.018) * 0.11

def clap(d=0.3):
    t = t_(d); n = bp(noise(d), 900, 4000)
    e = np.exp(-t / 0.06) + 0.6 * np.exp(-np.maximum(0, t - 0.012) / 0.01) * (t > 0.012)
    return n * e * 0.25

def flute(f, d, vib=5.2):
    """bansuri-like lead: sine with breath, vibrato and a soft scoop into the note"""
    t = t_(d)
    scoop = 1 - 0.03 * np.exp(-t / 0.06)
    v = 1 + 0.006 * np.sin(2 * np.pi * vib * t) * np.minimum(1, t / 0.35)
    ph = 2 * np.pi * np.cumsum(f * scoop * v) / SR
    y = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    y += 0.06 * bp(noise(d), f * 0.8, min(f * 3, 12000))
    e = np.minimum(1, t / 0.07) * np.minimum(1, (d - t) / 0.12).clip(0)
    return y * e * 0.22

# ----------------------------------------------------------------- music
PRESETS = {
    # key root (midi), scale, chord degrees per bar, style
    'warm':    dict(root=62, prog=[0, 4, 5, 3], minor=False),          # D: I V vi IV
    'bright':  dict(root=64, prog=[0, 5, 3, 4], minor=False),          # E: I vi IV V
    'tender':  dict(root=60, prog=[0, 2, 3, 4], minor=False),          # C: I iii IV V
    'festive': dict(root=65, prog=[0, 3, 4, 3], minor=False),          # F: I IV V IV
    'night':   dict(root=57, prog=[0, 5, 3, 4], minor=True),           # A minor-ish: i VI iv v
    'royal':   dict(root=63, prog=[0, 3, 5, 4], minor=False),          # Eb: I IV vi V
}
MAJ = [0, 2, 4, 5, 7, 9, 11]; MIN = [0, 2, 3, 5, 7, 8, 10]

def chord(root, deg, minor):
    sc = MIN if minor else MAJ
    return [root + sc[(deg + k) % 7] + 12 * ((deg + k) // 7) for k in (0, 2, 4)]

def music(total, bpm, scenes, preset, energies):
    P = PRESETS.get(preset, PRESETS['warm'])
    beat = 60 / bpm; bar = beat * 4
    n = int((total + 3) * SR)
    mus = np.zeros((n, 2)); drums = np.zeros((n, 2))
    sc_list = P['minor'] and MIN or MAJ

    def energy_at(t):
        for s, e in zip(scenes, energies):
            if s['start'] - 1e-6 <= t < s['start'] + s['dur']: return e
        return energies[-1]

    nbars = int(math.ceil(total / bar))
    for b in range(nbars):
        t0 = b * bar
        e = energy_at(t0 + 0.01)
        deg = P['prog'][b % len(P['prog'])]
        ch = chord(P['root'], deg, P['minor'])
        # pad: always (quiet at e0)
        for k, m in enumerate(ch):
            place(mus, pad_note(midi(m - 12), bar + 1.2, bright=0.35 + 0.1 * e), t0 - 0.3, gain=(0.45 if e == 0 else 0.75))
        place(mus, pad_note(midi(ch[0] - 24), bar + 1.2, bright=0.3), t0 - 0.3, gain=0.5)
        for bt in range(4):
            tb = t0 + bt * beat
            eb = energy_at(tb + 0.01)
            if eb >= 1:  # plucked arpeggio in 8ths
                for h in range(2):
                    idx = [0, 1, 2, 1, 0, 2, 1, 2][(bt * 2 + h) % 8]
                    m = ch[idx] + 12 + (12 if (bt * 2 + h) % 8 in (2, 5) else 0)
                    place(mus, ks_pluck(midi(m), 1.4, bright=0.5), tb + h * beat / 2 + 0.004 * rng.standard_normal(),
                          gain=(0.18 if eb == 1 else 0.24) * (1.0 if h == 0 else 0.8), pan=-0.3 + 0.6 * ((bt * 2 + h) % 2))
            if eb >= 2:  # bass
                if bt in (0, 2):
                    place(mus, bass_note(midi(ch[0] - 24), beat * 1.4), tb, gain=0.55)
                if bt == 1:
                    place(mus, bass_note(midi(ch[0] - 24), beat * 0.5), tb + beat / 2, gain=0.35)
            if eb >= 3:  # dholak groove + shaker
                if bt in (0, 2): place(drums, kick(), tb, gain=0.65)
                place(drums, dhol_low(), tb, gain=0.38 if bt in (0, 2) else 0.18, pan=-0.15)
                place(drums, dhol_high(), tb + beat * 0.5, gain=0.30, pan=0.2)
                if bt in (1, 3): place(drums, dhol_high(), tb + beat * 0.75, gain=0.16, pan=0.25)
                for s16 in range(4):
                    place(drums, shaker(), tb + s16 * beat / 4, gain=(0.9 if s16 % 2 else 0.5), pan=0.35)
            if eb >= 4:
                if bt in (1, 3): place(drums, clap(), tb, gain=0.6, pan=-0.05)
        # bell motif on bar downbeat at high energy
        if e >= 3 and b % 2 == 0:
            place(mus, fm_bell(midi(ch[2] + 24), 1.8, index=1.6) * 0.07, t0, pan=0.3)
        # flute phrase every 4 bars at energy >= 3 (pentatonic answer)
        if e >= 3 and b % 4 == 1:
            pent = [0, 2, 4, 7, 9]
            phrase = [(4, 0.5), (7, 0.5), (9, 1.0), (7, 0.5), (4, 1.5)] if (b // 4) % 2 == 0 else [(9, 0.5), (7, 0.5), (4, 0.5), (2, 0.5), (0, 2.0)]
            tt = t0 + beat
            for semis, beats in phrase:
                place(mus, flute(midi(P['root'] + 12 + semis), beats * beat * 0.98), tt, gain=0.55, pan=-0.1)
                tt += beats * beat

    # final chord ring-out on the last bar
    end = total
    last = chord(P['root'], 0, P['minor'])
    for m in last + [last[0] + 12]:
        place(mus, fm_bell(midi(m + 12), 3.0, index=1.2, decay=1.2) * 0.05, max(0, end - 2.6))

    mus = reverb(mus, wet=0.3); drums = reverb(drums, wet=0.12)
    out = mus + drums
    out = out[:int(total * SR)]
    # gentle fade in and a 1.8 s fade out
    fi = int(0.4 * SR); fo = int(1.8 * SR)
    out[:fi] *= np.linspace(0, 1, fi)[:, None]
    out[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
    return out

# ----------------------------------------------------------------- sound effects
def sfx_whoosh(d=0.65, f0=250, f1=4200, q=1.6):
    x = noise(d); t = np.arange(len(x)) / SR
    y = sweep_filter(x, f0, f1, q, 'geo')
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return y * e * 0.5
def sfx_swipe(): return sfx_whoosh(0.32, 900, 6000, 1.2) * 0.8
def sfx_suck():
    y = sfx_whoosh(0.7, 6000, 300, 1.4)[::-1] * 0.9
    return np.concatenate([y, 0.6 * dhol_low(0.4)])
def sfx_pop():
    d = 0.12; t = t_(d); f = 420 + 900 * np.exp(-t / 0.018) * rng.uniform(0.85, 1.15)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / 0.035) * 0.55
def sfx_tick():
    d = 0.06; t = t_(d)
    return (np.sin(2 * np.pi * 1850 * t) * 0.5 + bp(noise(d), 2000, 7000)) * np.exp(-t / 0.008) * 0.5
def sfx_ding():
    return (fm_bell(midi(88), 1.4, ratio=2.0, index=1.2, decay=0.45) * 0.4 + np.pad(fm_bell(midi(95), 1.4, ratio=2.0, index=1.0, decay=0.5), (int(0.11 * SR), 0))[:int(1.4 * SR)] * 0.35)
def sfx_notif():
    a = np.sin(2 * np.pi * 988 * t_(0.25)) * env_ad(int(0.25 * SR), 0.004, 0.07)
    b = np.sin(2 * np.pi * 1319 * t_(0.4)) * env_ad(int(0.4 * SR), 0.004, 0.12)
    return np.concatenate([a[:int(0.09 * SR)], b]) * 0.35
def sfx_buzz():
    d = 0.33; t = t_(d)
    one = np.sign(np.sin(2 * np.pi * 170 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 12 * t)) * np.minimum(1, t / 0.02) * np.minimum(1, (d - t) / 0.02)
    one = lp(one, 900) * 0.28
    return np.concatenate([one, np.zeros(int(0.12 * SR)), one])
def sfx_thud():
    d = 0.35; t = t_(d)
    return (np.sin(2 * np.pi * (60 + 40 * np.exp(-t / 0.04)) * t) * np.exp(-t / 0.09) + 0.4 * bp(noise(d), 300, 2500) * np.exp(-t / 0.025)) * 0.6
def sfx_sparkle(d=1.1):
    out = np.zeros(int(d * SR))
    for k in range(14):
        at = rng.uniform(0, d * 0.6); f = rng.uniform(2500, 6500)
        g = fm_bell(f, 0.5, ratio=1.41, index=0.6, decay=0.12) * rng.uniform(0.05, 0.12)
        i = int(at * SR); out[i:i + len(g)] += g[: len(out) - i]
    return out
def sfx_coins():
    d = 0.9; out = np.zeros(int(d * SR))
    for k in range(9):
        at = 0.05 * k + rng.uniform(0, 0.03); i = int(at * SR)
        t = t_(0.3); y = sum(np.sin(2 * np.pi * f * rng.uniform(0.97, 1.03) * t) / (j + 1) for j, f in enumerate([2350, 3170, 4710, 6230]))
        y = y * np.exp(-t / 0.05) * 0.18
        out[i:i + len(y)] += y[: len(out) - i]
    return out
def sfx_sync():
    a = np.sin(2 * np.pi * 660 * t_(0.12)) * env_ad(int(0.12 * SR), 0.003, 0.04)
    b = np.sin(2 * np.pi * 990 * t_(0.2)) * env_ad(int(0.2 * SR), 0.003, 0.06)
    return np.concatenate([a, b]) * 0.4
def sfx_hit():
    d = 2.2; t = t_(d)
    boom = np.sin(2 * np.pi * (42 + 60 * np.exp(-t / 0.06)) * t) * np.exp(-t / 0.5)
    crash = hp(noise(d), 3000) * np.exp(-t / 0.6) * 0.25
    return (boom * 0.8 + crash) * 0.8
def sfx_riser(d=1.6):
    x = noise(d); t = np.arange(len(x)) / SR
    y = sweep_filter(x, 300, 7000, 2.5, 'geo') * (t / d) ** 2
    return y * 0.55
def sfx_type(d=1.2):
    out = np.zeros(int(d * SR)); at = 0
    while at < d - 0.06:
        c = sfx_tick() * rng.uniform(0.4, 0.8); i = int(at * SR)
        out[i:i + len(c)] += c[: len(out) - i]; at += rng.uniform(0.06, 0.13)
    return out
def addl(a, b):
    """sum of two mono sounds of different lengths"""
    n = max(len(a), len(b)); out = np.zeros(n); out[:len(a)] += a; out[:len(b)] += b; return out
def sfx_stamp(): return addl(sfx_thud() * 1.2, sfx_tick())
def sfx_chime():
    out = np.zeros(int(1.6 * SR))
    for k, m in enumerate([76, 81, 88]):
        g = fm_bell(midi(m), 1.2, ratio=2.0, index=1.0, decay=0.4) * 0.25; i = int(k * 0.09 * SR)
        out[i:i + len(g)] += g[: len(out) - i]
    return out
def sfx_send(): return np.concatenate([sfx_whoosh(0.22, 1200, 7000, 1.2) * 0.7, sfx_pop()[:int(0.1 * SR)]])
def sfx_bell(): return fm_bell(midi(79), 3.0, ratio=2.76, index=2.0, decay=1.1) * 0.35
def sfx_dhol(): return addl(dhol_low(0.6) * 1.2, dhol_high(0.3) * 0.6)
def sfx_clock(d=2.0):
    out = np.zeros(int(d * SR))
    for k in range(int(d / 0.5)):
        c = sfx_tick() * (0.7 if k % 2 else 0.45); i = int(k * 0.5 * SR); out[i:i + len(c)] += c
    return out
def sfx_shutter(): return np.concatenate([sfx_tick() * 1.2, np.zeros(int(0.05 * SR)), sfx_tick()])

SFX = {k[4:]: v for k, v in globals().items() if k.startswith('sfx_')}

def sfx_track(total, cues):
    buf = np.zeros((int((total + 3) * SR), 2))
    for c in cues:
        fn = SFX.get(c['sfx'])
        if fn is None:
            print('  ! unknown sfx', c['sfx'], file=sys.stderr); continue
        x = fn()
        pan = float(rng.uniform(-0.25, 0.25))
        place(buf, x, c['t'], gain=c.get('gain', 1.0), pan=pan)
    buf = reverb(buf, wet=0.15)
    return buf[:int(total * SR)]

# ----------------------------------------------------------------- mix
def load_vo(path, total):
    x, sr = sf.read(path)
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = signal.resample_poly(x, SR, sr)
    x = hp(x, 80)
    # a little warmth and presence
    x = x + 0.25 * bp(x, 2500, 5000)
    out = np.zeros(int(total * SR)); out[:min(len(x), len(out))] = x[:len(out)]
    return out

def duck_env(vo, depth=0.6):
    win = int(0.03 * SR)
    e = np.sqrt(np.maximum(0, signal.convolve(vo ** 2, np.ones(win) / win, mode="same")))
    e = (e > 0.02).astype(float)
    # attack 60 ms, release 400 ms
    out = np.zeros_like(e); g = 0
    a, r = 1 - math.exp(-1 / (0.06 * SR)), 1 - math.exp(-1 / (0.4 * SR))
    # vectorised one-pole via lfilter on max envelope (approximate asymmetric smoothing)
    att = signal.lfilter([a], [1, -(1 - a)], e)
    rel = signal.lfilter([r], [1, -(1 - r)], np.maximum(e, att))
    env = np.maximum(att, rel)
    return 1 - depth * np.clip(env, 0, 1)

def loudness_norm(x, target=-14.0):
    try:
        import pyloudnorm as pyln
        meter = pyln.Meter(SR); l = meter.integrated_loudness(x)
        x = x * 10 ** ((target - l) / 20)
    except Exception:
        x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 10 ** ((target + 3) / 20)
    # soft limiter to -1 dBFS
    lim = 10 ** (-1 / 20)
    return np.tanh(x / lim) * lim

def main():
    out, meta_file = sys.argv[1], sys.argv[2]
    meta = json.load(open(meta_file))
    tl = json.load(open(os.path.join(out, 'timeline.json')))
    cues = json.load(open(os.path.join(out, 'cues.json')))
    total, scenes = tl['total'], tl['scenes']
    bpm = float(meta.get('bpm', tl.get('bpm', 100)))
    energies = [int(x) for x in meta.get('energy', '').split(',')] if meta.get('energy') else None
    if not energies or len(energies) != len(scenes):
        energies = [1] + [3] * (len(scenes) - 2) + [4] if len(scenes) > 2 else [3] * len(scenes)
    # a riser into the last scene
    cues = cues + [{'t': scenes[-1]['start'] - 1.6, 'sfx': 'riser', 'gain': 0.7}]

    m = music(total, bpm, scenes, meta.get('music', 'warm'), energies)
    s = sfx_track(total, cues)
    sf.write(os.path.join(out, 'music.wav'), m / (np.max(np.abs(m)) + 1e-9) * 0.9, SR)
    sf.write(os.path.join(out, 'sfx.wav'), s / (np.max(np.abs(s)) + 1e-9) * 0.9, SR)

    mg, sg = 10 ** (-4 / 20), 10 ** (-3 / 20)
    m_n = m / (np.sqrt(np.mean(m ** 2)) + 1e-9) * 0.1
    s_n = s / (np.max(np.abs(s)) + 1e-9) * 0.5
    sf.write(os.path.join(out, 'mix-music.wav'), loudness_norm(m_n), SR)
    sf.write(os.path.join(out, 'mix-novo.wav'), loudness_norm(m_n * mg + s_n * sg), SR)
    for lang in ('en', 'hi'):
        p = os.path.join(out, f'vo-{lang}.wav')
        if not os.path.exists(p): continue
        vo = load_vo(p, total)
        vo_n = vo / (np.sqrt(np.mean(vo[np.abs(vo) > 0.01] ** 2)) + 1e-9) * 0.16
        d = duck_env(vo, 0.62)[:, None]
        mix = m_n * mg * d + s_n * sg * (0.6 + 0.4 * d) + np.stack([vo_n, vo_n], 1)
        sf.write(os.path.join(out, f'mix-full-{lang}.wav'), loudness_norm(mix), SR)
        if lang == 'en':
            # layers at the full mix's level, for a player that switches them on and off
            import pyloudnorm as pyln
            G = 10 ** ((-14.0 - pyln.Meter(SR).integrated_loudness(mix)) / 20)
            lim = lambda x: np.tanh(x * G / 0.89) * 0.89
            pv = os.path.join(out, 'preview'); os.makedirs(pv, exist_ok=True)
            sf.write(os.path.join(pv, 'vo.wav'), lim(np.stack([vo_n, vo_n], 1)), SR)
            sf.write(os.path.join(pv, 'sfx.wav'), lim(s_n * sg), SR)
            sf.write(os.path.join(pv, 'music.wav'), lim(m_n * mg * 1.25), SR)
            sf.write(os.path.join(pv, 'music-duck.wav'), lim(m_n * mg * d), SR)
    print('audio done', out)

if __name__ == '__main__':
    main()
