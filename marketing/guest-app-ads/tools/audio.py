"""Music, sound effects and voiceover mix for one ad, all synthesized here (no samples, no licences).

    python3 tools/audio.py <ad-id>

Reads build/<ad>/meta.json (from render.cjs --meta: sound cues, VO start times, music style) and
build/<ad>/vo/NN.wav (from make_vo.py). Writes build/<ad>/{music,sfx,vo}.wav and the two mixes:
mix_full.wav (music + sfx + voiceover) and mix_novo.wav (music + sfx).
"""
import json, os, sys
import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = np.random.default_rng(11)


# ---------------------------------------------------------------- basics
def T(d):
    return np.arange(int(d * SR)) / SR


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def filt(x, kind, f, order=2):
    f = np.atleast_1d(f) / (SR / 2)
    f = np.clip(f, 1e-4, 0.999)
    b, a = signal.butter(order, f if len(f) > 1 else f[0], btype=kind)
    return signal.lfilter(b, a, x)


def env(n, a=0.005, d=0.3, s=0.0, r=0.05, hold=None):
    """ADSR-ish: attack a, then exponential decay toward sustain s (time constant d), release r at the end."""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-6), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-6)))
    rn = int(r * SR)
    if rn and n > rn:
        e[-rn:] *= np.linspace(1, 0, rn)
    return e


def add(buf, x, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= len(buf) or i + len(x) <= 0:
        return
    if i < 0:
        x, i = x[-i:], 0
    x = x[: len(buf) - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    if x.ndim == 1:
        buf[i:i + len(x), 0] += x * gain * l * 1.414
        buf[i:i + len(x), 1] += x * gain * r * 1.414
    else:
        buf[i:i + len(x)] += x * gain


def reverb(x, rt=1.6, wet=0.25, tone=4000):
    n = int(rt * SR)
    t = np.arange(n) / SR
    ir = np.stack([R.standard_normal(n), R.standard_normal(n)], 1) * np.exp(-6.9 * t / rt)[:, None]
    ir = np.stack([filt(ir[:, 0], "low", tone), filt(ir[:, 1], "low", tone)], 1)
    ir[: int(0.012 * SR)] = 0  # pre-delay
    ir /= np.sqrt((ir ** 2).sum() / 2)
    y = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)
    return x * (1 - wet) + y * wet


# ---------------------------------------------------------------- instruments
def ks(f, dur, decay=0.996, bright=0.6, seed=0):
    """Karplus-Strong plucked string."""
    rng = np.random.default_rng(seed)
    N = max(2, int(SR / f))
    n = int(dur * SR)
    y = np.zeros(n + N)
    burst = rng.uniform(-1, 1, N)
    burst = signal.lfilter([bright], [1, -(1 - bright)], burst)
    y[:N] = burst
    i = N
    while i < len(y):
        j = min(i + N, len(y))
        a = y[i - N:j - N]
        b = np.concatenate([[0.0], y[i - N:j - N - 1]]) if i - N == 0 else y[i - N - 1:j - N - 1]
        y[i:j] = decay * 0.5 * (a + b)
        i = j
    y = y[:n]
    y *= env(n, 0.001, 10, 1, 0.03)
    return y / (np.abs(y).max() + 1e-9)


def epiano(f, dur, tone=1.0):
    t = T(dur)
    y = np.zeros_like(t)
    for k, amp, d in [(1, 1, 1.6), (2, 0.35 * tone, 0.7), (3, 0.12 * tone, 0.4), (4.02, 0.08 * tone, 0.25), (7.1, 0.03 * tone, 0.08)]:
        y += amp * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d)
    y *= 1 + 0.06 * np.sin(2 * np.pi * 4.5 * t)
    return y * env(len(t), 0.004, 50, 1, 0.12)


def piano(f, dur):
    t = T(dur)
    y = np.zeros_like(t)
    B = 0.0004
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 12000:
            break
        y += (1 / k ** 1.3) * np.sin(2 * np.pi * fk * t + k) * np.exp(-t * (0.9 + 0.55 * k) * (f / 400) ** 0.3)
    y += 0.3 * filt(R.standard_normal(len(t)), "band", [f * 2, min(f * 8, 15000)]) * np.exp(-t / 0.01)
    return y * env(len(t), 0.002, 50, 1, 0.15)


def saw(f, t, ph=0.0):
    return signal.sawtooth(2 * np.pi * f * t + ph)


def pad(freqs, dur, cutoff=1600, a=0.8, r=1.2, vib=0.0):
    t = T(dur)
    y = np.zeros_like(t)
    for f in freqs:
        for det in (-0.006, 0.0, 0.0065):
            ff = f * (1 + det) * (1 + vib * np.sin(2 * np.pi * 5.2 * t))
            y += saw(ff, t, R.uniform(0, 6.28))
    y = filt(y, "low", cutoff)
    return y / (len(freqs) * 3) * env(len(t), a, 50, 1, r)


def bass(f, dur, drive=1.6):
    t = T(dur)
    y = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t)
    y = np.tanh(drive * y) / np.tanh(drive)
    return y * env(len(t), 0.004, dur * 0.8, 0.5, 0.05)


def bell(f, dur=1.6):
    t = T(dur)
    y = np.zeros_like(t)
    for k, amp, d in [(1, 1, 1.2), (2.76, 0.45, 0.5), (5.4, 0.25, 0.25), (8.93, 0.12, 0.12)]:
        y += amp * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d)
    return y * env(len(t), 0.001, 50, 1, 0.05)


def marimba(f, dur=0.6):
    t = T(dur)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22) + 0.25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / 0.05)
    return y * env(len(t), 0.002, 50, 1, 0.05)


def brass(freqs, dur):
    t = T(dur)
    y = sum(saw(f, t) + saw(f * 1.004, t) for f in freqs) / (2 * len(freqs))
    cut = 900 + 2600 * np.exp(-t / 0.15)
    out = np.zeros_like(y)
    # time-varying lowpass, in blocks
    blk = 1024
    zi = None
    for i in range(0, len(y), blk):
        b, a = signal.butter(2, min(cut[i] / (SR / 2), 0.99))
        if zi is None:
            zi = signal.lfilter_zi(b, a) * 0
        out[i:i + blk], zi = signal.lfilter(b, a, y[i:i + blk], zi=zi)
    return out * env(len(t), 0.02, 0.4, 0.6, 0.15)


def noise(d, seed=None):
    rng = np.random.default_rng(seed) if seed is not None else R
    return rng.standard_normal(int(d * SR))


# drums
def kick(d=0.45, f0=130, f1=45):
    t = T(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.035)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
    y += 0.25 * filt(noise(d), "low", 3000) * np.exp(-t / 0.004)
    return np.tanh(1.5 * y)


def clap(d=0.25):
    n = noise(d)
    n = filt(n, "band", [900, 3200])
    t = T(d)
    e = np.exp(-t / 0.06)
    for off in (0.0, 0.011, 0.022):
        e += 0.8 * np.exp(-np.maximum(t - off, 0) / 0.006) * (t >= off)
    return n * e * 0.6


def snare(d=0.25):
    t = T(d)
    return 0.6 * filt(noise(d), "band", [1500, 7000]) * np.exp(-t / 0.07) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)


def hat(d=0.06, open_=False):
    t = T(0.35 if open_ else d)
    return filt(noise(len(t) / SR), "high", 7000) * np.exp(-t / (0.12 if open_ else 0.018)) * 0.5


def shaker(d=0.12):
    t = T(d)
    return filt(noise(d), "band", [4000, 10000]) * (t / 0.03) * np.exp(-t / 0.035) * 0.5


def dha(d=0.6):
    t = T(d)
    f = 68 + 80 * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.28)
    y += 0.35 * filt(noise(d), "low", 900) * np.exp(-t / 0.02)
    return np.tanh(1.8 * y)


def tak(d=0.18, f=420):
    t = T(d)
    y = 0.7 * filt(noise(d), "band", [700, 3500]) * np.exp(-t / 0.018)
    y += 0.6 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.05)
    return y


def tom(f=110, d=0.6):
    t = T(d)
    ff = f * (1 + 0.5 * np.exp(-t / 0.03))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t / 0.25)


def crash(d=2.5):
    t = T(d)
    return filt(noise(d), "high", 4000) * np.exp(-t / 0.7) * 0.35


def riser(d=2.0):
    t = T(d)
    n = noise(d)
    out = np.zeros_like(n)
    blk = 2048
    for i in range(0, len(n), blk):
        fc = 400 + 6000 * (i / len(n)) ** 2
        out[i:i + blk] = filt(n[max(0, i - 512):i + blk], "band", [fc * 0.7, fc * 1.3])[-len(n[i:i + blk]):]
    return out * (t / d) ** 2 * 0.5


# ---------------------------------------------------------------- music styles
CH = {  # chord -> MIDI notes (triad/7th around middle C)
    "D": [62, 66, 69], "A": [57, 61, 64], "Bm": [59, 62, 66], "G": [55, 59, 62], "C": [60, 64, 67], "Em": [52, 55, 59],
    "Am": [57, 60, 64], "F": [53, 57, 60], "Dm": [62, 65, 69], "E": [52, 56, 59], "Fmaj7": [53, 57, 60, 64],
    "Em7": [52, 55, 59, 62], "Dm7": [50, 53, 57, 60], "Cmaj7": [48, 52, 55, 59], "Bb": [58, 62, 65], "Eb": [51, 55, 58],
    "Fs": [54, 58, 61], "Gm": [55, 58, 62],
}

STYLES = {
    # name: bpm, progression (one chord per bar), swing
    "playful": dict(bpm=104, prog=["D", "A", "Bm", "G"], swing=0.0),
    "dhol": dict(bpm=118, prog=["D", "C", "G", "D"], swing=0.58),
    "dhol2": dict(bpm=124, prog=["E", "D", "A", "E"], swing=0.58),
    "cinematic": dict(bpm=84, prog=["Am", "F", "C", "G"], swing=0.0),
    "piano": dict(bpm=70, prog=["C", "G", "Am", "F"], swing=0.0),
    "chill": dict(bpm=92, prog=["Fmaj7", "Em7", "Dm7", "Cmaj7"], swing=0.55),
}


def music(style, dur, drop, end):
    st = STYLES[style]
    beat = 60 / st["bpm"]
    bar = 4 * beat
    out = np.zeros((int((dur + 3) * SR), 2))
    dry = np.zeros_like(out)
    # bar grid so that `drop` lands on a downbeat
    g0 = drop - np.ceil(drop / bar) * bar
    sw = st["swing"]

    def s16(b, k):  # time of 16th k in bar starting at b (with swing on odd 16ths)
        pair, odd = divmod(k, 2)
        return b + pair * beat / 2 + (odd * beat / 2 * (sw if sw else 0.5))

    bi = 0
    b = g0
    while b < end - 0.05:
        ch = CH[st["prog"][bi % 4]]
        root = ch[0]
        main = b >= drop - 0.01
        last_bars = b + bar > end - 0.05
        tb = min(bar, end - b)

        def put(x, t, g, p=0.0, wet=True):
            if b <= t < end - 0.02:
                add(out if wet else dry, x, t, g, p)

        if style == "playful":
            put(pad([mtof(n) for n in ch], tb + 0.6, 1400, 0.3, 0.6), b, 0.10)
            for k in range(8):
                n = ch[[0, 1, 2, 1, 2, 0, 1, 2][k]] + (12 if k in (4, 6) else 0)
                if main or k % 2 == 0:
                    put(ks(mtof(n + 12), 0.35, 0.985, 0.8, seed=k), b + k * beat / 2, 0.20 if main else 0.24, (-0.4 if k % 2 else 0.4))
            for k in range(16):
                put(shaker(), s16(b, k), 0.10 if k % 2 else 0.05, 0.3, False)
            if main:
                for k in range(4):
                    if k in (0, 2):
                        put(kick(), b + k * beat, 0.55, 0, False)
                    else:
                        put(clap(), b + k * beat, 0.30, 0.1)
                for k in range(8):
                    put(bass(mtof(root - 24 + (12 if k in (3, 7) else 0)), beat * 0.45), b + k * beat / 2, 0.30, 0, False)
                mel = [ch[2] + 12, ch[1] + 12, ch[0] + 24, ch[1] + 12]
                for k, n in enumerate(mel):
                    if (bi + k) % 3 != 2:
                        put(bell(mtof(n), 1.2), b + k * beat, 0.07, 0.2 * (k - 1.5))
        elif style in ("dhol", "dhol2"):
            put(pad([mtof(n) for n in ch], tb + 0.4, 1100, 0.15, 0.4), b, 0.07)
            # dhol chaal: bass "dha" + treble "tak", swung 16ths
            bass_steps, treb = [0, 6, 8, 14], [2, 4, 10, 12]
            for k in range(16):
                if main and k in bass_steps:
                    put(dha(), s16(b, k), 0.55, -0.1, False)
                if k in treb:
                    put(tak(), s16(b, k), 0.32 if main else 0.22, 0.2)
                elif k % 2 == 1:
                    put(tak(0.1, 520), s16(b, k), 0.10, 0.25)
            if main:
                for k in (1, 3):
                    put(clap(), b + k * beat, 0.32, -0.15)
                for k in range(8):
                    put(bass(mtof(root - 24 + (7 if k in (3, 6) else 0)), beat * 0.4), s16(b, 2 * k), 0.32, 0, False)
                if bi % 2 == 1:
                    put(brass([mtof(n) for n in ch], beat * 0.45), b + beat * 2.5, 0.10, 0)
            # tumbi riff (bright, short KS) - the hook
            riff = [12, 12, 7, 12, 10, 12, 7, 4] if bi % 2 == 0 else [12, 14, 12, 10, 7, 10, 7, 4]
            for k, iv in enumerate(riff):
                if main or bi % 2 == 0:
                    put(ks(mtof(st_key(style) + iv + 12), 0.25, 0.975, 0.9, seed=k), s16(b, 2 * k), 0.20, 0.35)
        elif style == "cinematic":
            put(pad([mtof(n) for n in ch] + [mtof(root - 12)], tb + 1.2, 1300 if not main else 2200, 0.9, 1.2, 0.002), b, 0.16 if main else 0.12)
            arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[2], ch[1]]
            steps = 8 if main else 4
            for k in range(steps):
                n = arp[k * (8 // steps)]
                put(piano(mtof(n + 12), 1.6), b + k * bar / steps, 0.14 if main else 0.16, 0.25 * np.sin(k))
            put(kick(0.5, 90, 40), b, 0.35 if main else 0.22, 0, False)
            put(kick(0.5, 90, 40), b + beat * 0.6, 0.18 if main else 0.12, 0, False)
            if main:
                put(tom(85), b + 2 * beat, 0.30, -0.2)
                put(bass(mtof(root - 24), bar * 0.95, 1.2), b, 0.22, 0, False)
                if bi % 2 == 0:
                    put(bell(mtof(ch[2] + 24), 2.0), b + beat * 1.5, 0.05, 0.4)
        elif style == "piano":
            put(pad([mtof(n) for n in ch], tb + 1.5, 1000 if not main else 1500, 1.2, 1.5, 0.003), b, 0.07 if not main else 0.12)
            left = [root - 12, root - 5, root, root - 5]
            for k, n in enumerate(left):
                put(piano(mtof(n), 2.0), b + k * beat, 0.16, -0.2)
            mel_bank = [[ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12], [ch[1] + 12, ch[2] + 12, ch[0] + 24, ch[2] + 12]]
            mel = mel_bank[bi % 2]
            for k, n in enumerate(mel):
                if k != 3 or main:
                    put(piano(mtof(n), 2.0), b + k * beat + (beat / 2 if k == 3 else 0), 0.13, 0.2)
            if main:
                put(bass(mtof(root - 24), bar, 1.0), b, 0.14, 0, False)
                put(kick(0.5, 80, 40), b, 0.12, 0, False)
                for k in (1, 3):
                    put(ks(mtof(ch[(bi + k) % 3] + 24), 0.8, 0.993, 0.7, seed=bi + k), b + k * beat + beat / 2, 0.07, 0.4)
        elif style == "chill":
            put(pad([mtof(n) for n in ch], tb + 0.8, 900, 0.4, 0.8), b, 0.08)
            for k, off in enumerate([0, 1.5]):
                for n in ch:
                    put(epiano(mtof(n), 1.8, 0.8), b + off * beat + 0.012 * k, 0.07, 0.15)
            for k in range(8):
                put(hat(), s16(b, 2 * k), 0.10 if k % 2 else 0.06, 0.3, False)
            if main:
                for t_, x, g in [(0, kick(), 0.5), (2.5, kick(), 0.35), (1, snare(), 0.25), (3, snare(), 0.25)]:
                    put(x, b + t_ * beat, g, 0, False)
                for k, (n, l) in enumerate([(root, 1.4), (root, 0.4), (root + 7, 1.0), (root + 5, 1.0)]):
                    put(bass(mtof(n - 24), beat * l * 0.9), b + [0, 1.5, 2, 3][k] * beat, 0.28, 0, False)
                for k in (0, 2):
                    if (bi + k) % 4 != 3:
                        put(marimba(mtof(ch[(k + bi) % len(ch)] + 24)), b + (k + 0.5) * beat, 0.08, 0.3)
        # riser into the drop
        if not main and b + bar >= drop - 0.01 and drop > 2:
            add(out, riser(min(2.0, drop)), drop - min(2.0, drop), 0.35)
        bi += 1
        b += bar
    # ending sting at `end`
    if end < dur:
        key = CH[st["prog"][0]]
        fr = [mtof(n) for n in key] + [mtof(key[0] - 12), mtof(key[0] + 12)]
        add(out, pad(fr, dur - end + 1, 2000, 0.02, 2.5), end, 0.22)
        add(dry, kick(0.8, 120, 38), end, 0.6)
        add(out, crash(3.0), end, 0.5, 0.2)
        if style in ("dhol", "dhol2"):
            add(dry, dha(), end, 0.6)
        for i, n in enumerate(key + [key[0] + 12]):
            add(out, bell(mtof(n + 12), 2.5), end + 0.09 * i, 0.06, -0.3 + 0.2 * i)
    mixd = reverb(out, 1.8 if style in ("cinematic", "piano") else 1.2, 0.28) + dry
    mixd = mixd[: int(dur * SR)]
    fade = int(1.2 * SR)
    mixd[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return mixd


def st_key(style):
    return {"dhol": 62, "dhol2": 64}[style]


# ---------------------------------------------------------------- sound effects
def sfx_bank():
    def whoosh(d=0.7, up=False):
        n = noise(d, 3)
        t = T(d)
        out = np.zeros_like(n)
        blk = 1024
        for i in range(0, len(n), blk):
            k = i / len(n)
            fc = (300 + 3500 * k) if up else (2500 - 1900 * k)
            seg = n[max(0, i - 256):i + blk]
            out[i:i + blk] = filt(seg, "band", [fc * 0.6, fc * 1.6])[-len(n[i:i + blk]):]
        e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
        return out * e * 0.9

    def pop():
        t = T(0.12)
        f = 250 + 700 * np.exp(-t / 0.02)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.035) * 0.8

    def tap():
        t = T(0.05)
        return (0.5 * filt(noise(0.05, 5), "band", [2000, 6000]) * np.exp(-t / 0.004) + 0.5 * np.sin(2 * np.pi * 1700 * t) * np.exp(-t / 0.01))

    def ding():
        return bell(mtof(88), 1.0) * 0.5 + np.concatenate([np.zeros(int(0.09 * SR)), bell(mtof(93), 1.0)])[: int(SR)] * 0.5

    def notify():
        x = marimba(mtof(84), 0.4) * 0.6
        y = np.concatenate([np.zeros(int(0.1 * SR)), marimba(mtof(91), 0.5) * 0.6])
        n = max(len(x), len(y))
        return np.pad(x, (0, n - len(x))) + np.pad(y, (0, n - len(y)))

    def buzz():
        t = T(0.9)
        y = signal.square(2 * np.pi * 160 * t) * 0.3 + np.sin(2 * np.pi * 80 * t) * 0.5
        gate = ((t % 0.45) < 0.32).astype(float)
        return filt(y * gate, "low", 600) * 0.7

    def ring():
        t = T(1.0)
        y = (np.sin(2 * np.pi * 1320 * t) + np.sin(2 * np.pi * 1650 * t)) * ((t * 20 % 1) < 0.5)
        y *= ((t % 0.5) < 0.4)
        return filt(y, "low", 4000) * 0.22

    def chime():
        out = np.zeros(int(1.8 * SR))
        for i, n in enumerate([84, 88, 91, 96]):
            add2(out, bell(mtof(n), 1.4) * 0.35, 0.07 * i)
        return out

    def sparkle():
        out = np.zeros(int(1.5 * SR))
        rng = np.random.default_rng(4)
        for i in range(9):
            add2(out, bell(mtof(rng.choice([96, 98, 100, 103, 105, 108])), 0.8) * 0.12, 0.05 * i)
        return out

    def shutter():
        t1 = T(0.03)
        a = filt(noise(0.03, 8), "high", 1500) * np.exp(-t1 / 0.005)
        b = filt(noise(0.05, 9), "band", [800, 5000]) * np.exp(-T(0.05) / 0.008)
        wind = filt(noise(0.25, 10), "band", [1500, 4000]) * np.linspace(0.3, 0, int(0.25 * SR))
        out = np.zeros(int(0.4 * SR))
        add2(out, a, 0)
        add2(out, b * 0.8, 0.075)
        add2(out, wind * 0.4, 0.1)
        return out * 1.3

    def tada():
        out = np.zeros(int(2.2 * SR))
        add2(out, brass([mtof(n) for n in (60, 64, 67, 72)], 0.18) * 0.6, 0)
        add2(out, brass([mtof(n) for n in (65, 69, 72, 77)], 1.2) * 0.7, 0.2)
        add2(out, crash(2.0) * 0.6, 0.2)
        return out

    def win():
        out = tada()
        for i, n in enumerate([72, 76, 79, 84, 88]):
            add2(out, bell(mtof(n), 1.0) * 0.18, 0.2 + 0.06 * i)
        return out

    def type_():
        t = T(0.03)
        return filt(noise(0.03, 12), "band", [1500, 5000]) * np.exp(-t / 0.004) * 0.5

    def send():
        t = T(0.25)
        f = 500 + 1600 * (t / 0.25)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.25) * 0.35

    def paper():
        t = T(0.7)
        n = filt(noise(0.7, 14), "band", [1200, 7000])
        am = np.abs(filt(noise(0.7, 15), "low", 30))
        am /= am.max()
        return n * am * np.sin(np.pi * t / 0.7) * 0.6

    def thud():
        return kick(0.4, 90, 40) * 0.8

    def success():
        out = np.zeros(int(1.0 * SR))
        add2(out, marimba(mtof(79)) * 0.5, 0)
        add2(out, marimba(mtof(86)) * 0.5, 0.1)
        return out

    def swoosh():
        return whoosh(0.45)

    def rise():
        return riser(1.2) * 1.4

    def heart():
        out = np.zeros(int(0.9 * SR))
        add2(out, kick(0.3, 70, 40) * 0.8, 0)
        add2(out, kick(0.3, 70, 40) * 0.6, 0.22)
        return out

    def bloop():
        t = T(0.18)
        f = 400 + 500 * (t / 0.18)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.06) * 0.6

    return dict(whoosh=whoosh(), whoosh_up=whoosh(0.9, True), pop=pop(), tap=tap(), ding=ding(), notify=notify(), buzz=buzz(),
                ring=ring(), chime=chime(), sparkle=sparkle(), shutter=shutter(), tada=tada(), win=win(), type=type_(), send=send(),
                paper=paper(), thud=thud(), success=success(), swoosh=swoosh(), rise=rise(), heart=heart(), bloop=bloop())


def add2(buf, x, t):
    i = int(t * SR)
    x = x[: max(0, len(buf) - i)]
    buf[i:i + len(x)] += x


# ---------------------------------------------------------------- mix
def main(ad):
    d = os.path.join(ROOT, "build", ad)
    meta = json.load(open(os.path.join(d, "meta.json")))
    dur = meta["dur"]
    n = int(dur * SR)
    m = meta["music"]
    mus = music(m["style"], dur, m.get("drop", 0), m.get("end", dur))
    mus *= 0.085 / (np.sqrt((mus ** 2).mean()) + 1e-9) * m.get("level", 1.0)

    bank = sfx_bank()
    fx = np.zeros((n, 2))
    for c in meta["cues"]:
        x = bank[c["name"]]
        add(fx, x, c["t"], c.get("gain", 1) * 0.55, c.get("pan", 0))

    vo = np.zeros((n, 2))
    active = np.zeros(n)
    vdir = os.path.join(d, "vo")
    for i, t in enumerate(meta["vo"]):
        p = os.path.join(vdir, f"{i:02d}.wav")
        if t is None or not os.path.exists(p):
            continue
        x, sr = sf.read(p)
        if sr != SR:
            x = signal.resample_poly(x, SR, sr)
        x = filt(x, "high", 90)
        add(vo, x, t, 0.9)
        a, b = int(t * SR), min(n, int(t * SR) + len(x))
        active[a:b] = 1
        if i + 1 < len(meta["vo"]) and meta["vo"][i + 1] is not None and t + len(x) / SR > meta["vo"][i + 1] + 0.05:
            print(f"  ! VO line {i} ({len(x) / SR:.2f}s) overlaps line {i + 1} at {meta['vo'][i + 1]}")
        if t + len(x) / SR > dur:
            print(f"  ! VO line {i} runs past the end")
    if active.any():
        vo *= 0.14 / (np.sqrt((vo[active > 0] ** 2).mean()) + 1e-9)
    # duck music under the voice (attack 80ms, release 450ms)
    duck = signal.lfilter([1 - np.exp(-1 / (0.08 * SR))], [1, -np.exp(-1 / (0.08 * SR))], active)
    duck = np.maximum(duck, signal.lfilter([1 - np.exp(-1 / (0.45 * SR))], [1, -np.exp(-1 / (0.45 * SR))], active))
    gain_full = 1 - 0.55 * np.clip(duck, 0, 1)

    def norm(x, peak=0.89):
        return x * (peak / (np.abs(x).max() + 1e-9))

    fx *= 1.6

    sf.write(os.path.join(d, "music.wav"), norm(mus), SR)
    sf.write(os.path.join(d, "sfx.wav"), norm(fx), SR)
    sf.write(os.path.join(d, "vo.wav"), norm(vo), SR)
    full = mus * gain_full[:, None] + fx + vo
    novo = mus * 1.15 + fx
    sf.write(os.path.join(d, "mix_full.wav"), np.tanh(full * 1.2) / 1.2, SR)
    sf.write(os.path.join(d, "mix_novo.wav"), np.tanh(novo * 1.2) / 1.2, SR)
    print(ad, "audio done:", len(meta["cues"]), "cues,", sum(1 for v in meta["vo"] if v is not None), "VO lines,", m["style"])


if __name__ == "__main__":
    for a in sys.argv[1:]:
        main(a)
