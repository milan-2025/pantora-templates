"""Music bed, sound effects and the final mixes for one ad. Everything is
synthesised here (no sample packs, so no licence questions).

    python make-audio.py <manifest.json> <out-dir>

manifest.json (written by render.mjs once the scene timing is final) holds the
ad's length, the voice-over lines with their start times, the sound-effect
cues and the music settings. Writes to <out-dir>:
    stems/music.wav  stems/sfx.wav  stems/vo.wav
    mix-full.wav     music + sound effects + voice-over
    mix-no-vo.wav    music + sound effects
    mix-music.wav    music only
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
rng = np.random.default_rng(7)


def T(d):
    return np.arange(int(d * SR)) / SR


def env_ad(n, a=0.005, d=0.3, curve=1.0):
    """attack then exponential decay envelope of n samples"""
    t = np.arange(n) / SR
    e = np.exp(-t / max(d, 1e-4)) ** curve
    na = max(1, int(a * SR))
    e[:na] *= np.linspace(0, 1, na)
    return e


def lp(x, fc, order=2):
    b, a = signal.butter(order, min(fc, SR / 2 - 100) / (SR / 2), "low")
    return signal.lfilter(b, a, x)


def hp(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), "high")
    return signal.lfilter(b, a, x)


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), min(hi, SR / 2 - 100) / (SR / 2)], "band")
    return signal.lfilter(b, a, x)


def noise(d):
    return rng.standard_normal(int(d * SR))


def shaped_noise(d, center, width):
    """noise whose band centre (Hz) follows center(t) — via STFT masking"""
    x = noise(d + 0.1)
    f, tt, Z = signal.stft(x, SR, nperseg=1024)
    c = np.array([center(min(ti, d) / d) for ti in tt])
    w = np.array([width(min(ti, d) / d) for ti in tt])
    mask = np.exp(-0.5 * ((np.log2(f[:, None] + 20) - np.log2(c[None, :])) / w[None, :]) ** 2)
    _, y = signal.istft(Z * mask, SR, nperseg=1024)
    y = y[: int(d * SR)]
    return y / (np.max(np.abs(y)) + 1e-9)


def fm_bell(f, d=1.2, ratio=3.5, index=2.5, decay=0.5):
    t = T(d)
    mod = index * np.exp(-t / (decay * 0.6)) * np.sin(2 * np.pi * f * ratio * t)
    return lp(np.sin(2 * np.pi * f * t + mod) * env_ad(len(t), 0.002, decay), 9000, 4)


def reverb(x, wet=0.25, size=1.2):
    n = int(size * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t / (size / 5))
    ir = lp(ir, 6000)
    ir /= np.sqrt(np.sum(ir ** 2))
    y = signal.fftconvolve(x, ir)[: len(x) + n]
    out = np.zeros(len(y))
    out[: len(x)] += x * (1 - wet)
    out += y * wet
    return out


# ---------------------------------------------------------------- effects
def sfx_whoosh(o):
    d = o.get("dur", 0.45)
    y = shaped_noise(d, lambda k: 300 * (12 ** k) if k < 0.6 else 300 * 12 ** 0.6 * (0.7 ** ((k - 0.6) * 5)), lambda k: 0.7)
    e = np.sin(np.pi * np.clip(np.linspace(0, 1, len(y)) * 1.0, 0, 1)) ** 1.5
    return y * e * 0.5


def sfx_swoosh(o):
    d = o.get("dur", 0.6)
    y = shaped_noise(d, lambda k: 500 * (14 ** k), lambda k: 0.55)
    e = np.sin(np.pi * np.linspace(0, 1, len(y))) ** 2
    return y * e * 0.55


def sfx_pop(o):
    d = 0.12
    t = T(d)
    f = 320 + 700 * np.exp(-t / 0.018)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(len(t), 0.001, 0.035)
    return reverb(y * 0.8, 0.12, 0.4)


def sfx_tap(o):
    t = T(0.08)
    y = np.sin(2 * np.pi * 1800 * t) * env_ad(len(t), 0.0005, 0.008) * 0.5
    y += np.sin(2 * np.pi * 180 * t) * env_ad(len(t), 0.001, 0.02) * 0.6
    return y


def sfx_tick(o):
    t = T(0.25)
    y = np.sin(2 * np.pi * 2093 * t) * env_ad(len(t), 0.001, 0.06) * 0.5 + np.sin(2 * np.pi * 3136 * t) * env_ad(len(t), 0.001, 0.04) * 0.3
    return reverb(y, 0.2, 0.5)


def sfx_ding(o):
    y = fm_bell(1318.5, 1.4, 3.01, 1.2, 0.45) * 0.55
    y2 = fm_bell(1975.5, 1.4, 3.01, 1.0, 0.5) * 0.5
    pad = np.zeros(int(0.11 * SR))
    out = np.zeros(len(y) + len(pad))
    out[: len(y)] += y
    out[len(pad):] += y2
    return reverb(out, 0.25, 0.9)


def sfx_cash(o):
    # drawer rattle + two bright bells
    r = bp(noise(0.18), 2000, 7000) * env_ad(int(0.18 * SR), 0.002, 0.05) * 0.35
    b1 = fm_bell(2093, 1.0, 1.41, 1.4, 0.25) * 0.45
    b2 = fm_bell(2637, 1.2, 1.41, 1.4, 0.35) * 0.5
    out = np.zeros(int(1.4 * SR))
    out[: len(r)] += r
    s1 = int(0.06 * SR)
    out[s1 : s1 + len(b1)] += b1
    s2 = int(0.17 * SR)
    out[s2 : s2 + len(b2)] += b2[: len(out) - s2]
    return reverb(out, 0.22, 0.8)


def sfx_type(o):
    d = o.get("dur", 1.0)
    out = np.zeros(int((d + 0.1) * SR))
    t = 0.0
    while t < d:
        n = int(0.03 * SR)
        click = hp(noise(0.03), 2500) * env_ad(n, 0.0005, 0.006) * (0.25 + 0.15 * rng.random())
        thump = np.sin(2 * np.pi * (300 + 80 * rng.random()) * T(0.03)) * env_ad(n, 0.001, 0.01) * 0.2
        i = int(t * SR)
        out[i : i + n] += (click + thump)[: len(out) - i]
        t += 0.06 + 0.06 * rng.random()
    return out


def sfx_success(o):
    out = np.zeros(int(1.6 * SR))
    for j, f in enumerate([783.99, 987.77, 1174.66, 1567.98]):
        b = fm_bell(f, 1.2, 2.0, 1.2, 0.4) * 0.35
        s = int(j * 0.085 * SR)
        out[s : s + len(b)] += b[: len(out) - s]
    return reverb(out, 0.3, 1.0)


def sfx_sparkle(o):
    d = o.get("dur", 1.2)
    out = np.zeros(int((d + 0.6) * SR))
    for _ in range(26):
        f = 2500 + 4000 * rng.random()
        s = int(rng.random() * d * SR)
        b = np.sin(2 * np.pi * f * T(0.4)) * env_ad(int(0.4 * SR), 0.002, 0.07) * (0.08 + 0.1 * rng.random())
        out[s : s + len(b)] += b[: len(out) - s]
    return reverb(out, 0.4, 1.2)


def sfx_thud(o):
    t = T(0.6)
    f = 45 + 70 * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(len(t), 0.002, 0.18) * 0.9
    y += lp(noise(0.6), 900) * env_ad(len(t), 0.001, 0.03) * 0.25
    return y


def sfx_impact(o):
    t = T(2.0)
    f = 38 + 90 * np.exp(-t / 0.06)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(len(t), 0.002, 0.45) * 0.9
    hit = lp(noise(2.0), 3000) * env_ad(len(t), 0.001, 0.08) * 0.35
    shimmer = sfx_sparkle({"dur": 0.8})
    out = sub + hit
    out[: len(shimmer)] += shimmer[: len(out)] * 0.6
    return reverb(out, 0.3, 1.6)


def sfx_riser(o):
    d = o.get("dur", 0.75)
    y = shaped_noise(d, lambda k: 400 * (20 ** k), lambda k: 0.5)
    e = np.linspace(0, 1, len(y)) ** 2
    t = T(d)
    tone = np.sin(2 * np.pi * np.cumsum(200 + 600 * (t / d) ** 2) / SR) * 0.15
    return (y * 0.6 + tone) * e


def sfx_error(o):
    out = np.zeros(int(0.55 * SR))
    for j, f in enumerate([233.08, 196.0]):
        t = T(0.16)
        y = signal.sawtooth(2 * np.pi * f * t) * env_ad(len(t), 0.005, 0.08)
        y = lp(y, 1200) * 0.35
        s = int(j * 0.18 * SR)
        out[s : s + len(y)] += y
    return out


def sfx_send(o):
    y = shaped_noise(0.3, lambda k: 800 * (8 ** k), lambda k: 0.4)
    return y * np.sin(np.pi * np.linspace(0, 1, len(y))) * 0.35


def sfx_drop(o):
    t = T(0.25)
    f = 220 + 500 * np.exp(-t / 0.03)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(len(t), 0.001, 0.06) * 0.7
    return reverb(y, 0.12, 0.4)


def sfx_count(o):
    d = o.get("dur", 1.2)
    out = np.zeros(int((d + 0.1) * SR))
    t, step = 0.0, 0.045
    while t < d:
        n = int(0.02 * SR)
        c = np.sin(2 * np.pi * (2400 + 600 * t / d) * T(0.02)) * env_ad(n, 0.0005, 0.004) * (0.15 + 0.2 * t / d)
        i = int(t * SR)
        out[i : i + n] += c[: len(out) - i]
        t += step * (1 + 0.6 * (t / d) ** 2)
    return out


def sfx_doorbell(o):
    out = np.zeros(int(2.2 * SR))
    for j, f in enumerate([659.25, 523.25]):
        b = fm_bell(f, 1.6, 2.0, 1.5, 0.7) * 0.5
        s = int(j * 0.55 * SR)
        out[s : s + len(b)] += b[: len(out) - s]
    return reverb(out, 0.35, 1.3)


def sfx_print(o):
    d = o.get("dur", 1.5)
    t = T(d)
    motor = bp(noise(d), 300, 1400) * (0.5 + 0.5 * np.sin(2 * np.pi * 18 * t) ** 2) * 0.25
    clicks = np.zeros(len(t))
    for k in np.arange(0, d, 0.11):
        i = int(k * SR)
        c = hp(noise(0.015), 2000) * env_ad(int(0.015 * SR), 0.0005, 0.004) * 0.2
        clicks[i : i + len(c)] += c[: len(t) - i]
    fade = np.minimum(1, np.minimum(t / 0.05, (d - t) / 0.1))
    return (motor + clicks) * fade


def sfx_clock(o):
    d = o.get("dur", 2.0)
    out = np.zeros(int((d + 0.1) * SR))
    for j, k in enumerate(np.arange(0, d, 0.5)):
        n = int(0.04 * SR)
        f = 3200 if j % 2 == 0 else 2600
        c = bp(noise(0.04), f * 0.8, f * 1.2) * env_ad(n, 0.0005, 0.006) * 0.4
        i = int(k * SR)
        out[i : i + n] += c[: len(out) - i]
    return out


def sfx_paper(o):
    d = o.get("dur", 0.5)
    y = bp(noise(d), 1500, 8000) * (0.4 + 0.6 * rng.random(int(d * SR)) ** 4)
    return y * np.sin(np.pi * np.linspace(0, 1, len(y))) * 0.3


SFX = {k[4:]: v for k, v in globals().items() if k.startswith("sfx_")}


# ---------------------------------------------------------------- music
def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def pad_voice(f, d):
    t = T(d)
    y = np.zeros(len(t))
    for det in (-0.004, 0.004):
        for h in range(1, 7):
            y += np.sin(2 * np.pi * f * (1 + det) * h * t + h) / (h ** 1.4)
    a = min(0.35, d / 3)
    e = np.minimum(1, np.minimum(t / a, (d - t) / 0.4 + 0.0))
    return y * np.clip(e, 0, 1)


def pluck(f, d=0.6, bright=1.0):
    t = T(d)
    mod = 1.6 * bright * np.exp(-t / 0.08) * np.sin(2 * np.pi * f * 2 * t)
    y = np.sin(2 * np.pi * f * t + mod) * env_ad(len(t), 0.003, 0.22)
    return y


def kick():
    t = T(0.35)
    f = 48 + 100 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(len(t), 0.001, 0.12)


def clap():
    d = 0.2
    y = bp(noise(d), 900, 4000)
    e = np.zeros(int(d * SR))
    for k, g in ((0, 1), (0.012, 0.8), (0.024, 0.6)):
        i = int(k * SR)
        e[i:] += g * env_ad(len(e) - i, 0.0005, 0.05)
    return y * e * 0.5


def hat():
    return hp(noise(0.06), 7000) * env_ad(int(0.06 * SR), 0.0005, 0.015) * 0.35


PROGS = {
    "bright": [(0, [0, 4, 7]), (7, [-5, -1, 2]), (9, [-3, 0, 4]), (5, [-7, -3, 0])],  # I V vi IV
    "warm": [(9, [-3, 0, 4]), (5, [-7, -3, 0]), (0, [0, 4, 7]), (7, [-5, -1, 2])],  # vi IV I V
    "calm": [(0, [0, 4, 7, 11]), (5, [-7, -3, 0, 4]), (9, [-3, 0, 4, 7]), (5, [-7, -3, 0, 4])],  # Imaj7 IV vi IV
    "night": [(9, [-3, 0, 4]), (7, [-5, -1, 2]), (5, [-7, -3, 0]), (7, [-5, -1, 2])],  # vi V IV V
}


def music(total, cfg, drums_from, end_at):
    bpm = cfg.get("bpm", 100)
    key = cfg.get("key", 62)
    prog = PROGS[cfg.get("mood", "bright")]
    beat = 60.0 / bpm
    bar = beat * 4
    n = int((total + 3) * SR)
    L = np.zeros(n)
    R = np.zeros(n)

    def put(y, at, gl, gr=None):
        i = int(at * SR)
        if i >= n or i + len(y) <= 0:
            return
        if i < 0:
            y = y[-i:]
            i = 0
        m = min(len(y), n - i)
        L[i : i + m] += y[:m] * gl
        R[i : i + m] += y[:m] * (gl if gr is None else gr)

    nbars = int(np.ceil(end_at / bar))
    arp_pat = [0, 1, 2, 1, 3, 1, 2, 1]
    for b in range(nbars):
        t0 = b * bar
        root, chord = prog[b % len(prog)]
        # pad
        for j, iv in enumerate(chord):
            v = pad_voice(mtof(key + iv), bar + 0.3)
            put(lp(v, 2200) * 0.05, t0, 0.8 + 0.2 * (j % 2), 1.0 - 0.2 * (j % 2))
        # bass
        bnote = mtof(key - 24 + root if root < 7 else key - 36 + root)
        for k in (0, 2.5) if b * bar >= drums_from else (0,):
            d = beat * (2.4 if k == 0 else 1.4)
            t = T(d)
            y = (np.sin(2 * np.pi * bnote * t) + 0.25 * np.sin(4 * np.pi * bnote * t)) * np.minimum(1, (d - t) / 0.08) * env_ad(len(t), 0.01, 1.2)
            put(y * 0.32, t0 + k * beat, 1.0)
        # arpeggio pluck (8ths)
        tones = sorted(chord) + [chord[0] + 12]
        for s in range(8):
            if b * bar < drums_from * 0.5 and s % 2:
                continue
            m = key + 12 + tones[arp_pat[s] % len(tones)]
            put(pluck(mtof(m)) * 0.1, t0 + s * beat / 2, 0.6 + 0.4 * (s % 2), 1.0 - 0.4 * (s % 2))
        # drums
        if t0 >= drums_from:
            for k in range(4):
                if k in (0, 2):
                    put(kick() * 0.5, t0 + k * beat, 1.0)
                if k in (1, 3):
                    put(clap() * 0.22, t0 + k * beat, 0.9, 1.0)
            for s in range(8):
                put(hat() * (0.5 if s % 2 else 0.25), t0 + s * beat / 2 + (0.012 if s % 2 else 0), 0.7, 1.0)
    # final resolving chord under the end card
    for j, iv in enumerate([0, 4, 7, 12, 16]):
        v = pad_voice(mtof(key + iv), total - end_at + 2.5)
        put(lp(v, 2600) * 0.05, end_at, 1.0)
    for j, iv in enumerate([12, 16, 19, 24]):
        put(pluck(mtof(key + iv), 1.5) * 0.09, end_at + j * 0.09, 1.0)
    put(kick() * 0.5, end_at, 1.0)
    st = np.stack([L, R], 1)
    # stereo reverb for glue
    st = np.stack([reverb(st[:, 0], 0.18, 1.5)[:n], reverb(st[:, 1], 0.18, 1.6)[:n]], 1)
    return st[: int(total * SR)]


# ---------------------------------------------------------------- mix
def main():
    man = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    os.makedirs(os.path.join(out, "stems"), exist_ok=True)
    total = man["total"]
    n = int(total * SR)

    # voice-over
    vo = np.zeros(n)
    for ln in man["vo"]:
        if not ln.get("file"):
            continue
        y, sr = sf.read(os.path.join(out, ln["file"]))
        if y.ndim > 1:
            y = y.mean(1)
        if sr != SR:
            y = signal.resample_poly(y, SR, sr)
        i = int(ln["at"] * SR)
        m = min(len(y), n - i)
        vo[i : i + m] += y[:m]
    # gentle presence + compression-ish soft clip
    vo = vo + 0.25 * bp(vo, 2500, 6000)
    vo = np.tanh(vo * 1.3) / np.tanh(1.3)

    # effects
    fx = np.zeros((n, 2))
    for c in man["cues"]:
        fn = SFX.get(c["name"])
        if not fn:
            print("  unknown sfx", c["name"])
            continue
        y = fn(c) * c.get("gain", 1.0)
        i = int(c["t"] * SR)
        if i < 0:
            y, i = y[-i:], 0
        m = min(len(y), n - i)
        if m <= 0:
            continue
        pan = c.get("pan", 0.0)
        fx[i : i + m, 0] += y[:m] * (1 - max(0, pan))
        fx[i : i + m, 1] += y[:m] * (1 + min(0, pan))

    # music: drums come in at the second scene; the end chord lands on the last scene
    scenes = man["scenes"]
    drums_from = scenes[1]["start"] if len(scenes) > 1 else 0
    end_at = scenes[-1]["start"]
    mus = music(total, man.get("music", {}), drums_from, end_at)
    # fade in/out
    t = np.arange(n) / SR
    fade = np.clip(t / 0.4, 0, 1) * np.clip((total - t) / 1.6, 0, 1)
    mus *= fade[:, None]
    fx *= np.clip((total - t) / 0.3, 0, 1)[:, None]

    # duck the music under the voice
    envv = np.abs(vo)
    envv = signal.lfilter([1 - np.exp(-1 / (0.12 * SR))], [1, -np.exp(-1 / (0.12 * SR))], envv)
    w = int(0.25 * SR)
    c = np.cumsum(np.concatenate([np.zeros(w // 2), envv, np.zeros(w - w // 2)]))
    envv = (c[w:] - c[:-w]) / w
    duck = 1 - 0.55 * np.clip(envv / (np.percentile(envv[envv > 1e-4], 60) if np.any(envv > 1e-4) else 1), 0, 1)

    def norm(x, peak=0.89):
        p = np.max(np.abs(x)) or 1
        return x / p * peak

    music_only = mus * 0.9
    sf.write(os.path.join(out, "stems", "music.wav"), norm(music_only, 0.7), SR)
    sf.write(os.path.join(out, "stems", "sfx.wav"), norm(fx, 0.8), SR)
    sf.write(os.path.join(out, "stems", "vo.wav"), norm(vo), SR)

    full = music_only * duck[:, None] * 0.55 + fx * 0.75 + np.stack([vo, vo], 1) * 1.0
    novo = music_only * 0.7 + fx * 0.8
    sf.write(os.path.join(out, "mix-full.wav"), norm(full), SR)
    sf.write(os.path.join(out, "mix-no-vo.wav"), norm(novo), SR)
    sf.write(os.path.join(out, "mix-music.wav"), norm(music_only, 0.85), SR)
    print(f"  audio: {total:.1f}s, {len(man['cues'])} effects, {len(man['vo'])} voice lines")


if __name__ == "__main__":
    main()
