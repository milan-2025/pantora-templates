"""
Soundtrack for an ad: original music, sound effects and an optional voiceover, all generated here
(no samples or stock audio), timed from out/<name>.json, which render.mjs writes.

    python3 marketing/photos-ads/audio.py ad1-guests --voice /path/to/en_GB-cori-high.onnx

Writes out/<name>.full.wav (music + effects + voice), out/<name>.novo.wav (music + effects) and the stems
out/<name>.music.wav, .sfx.wav and .voice.wav. The voice is Piper TTS (pip install piper-tts) with a
voice model from https://huggingface.co/rhasspy/piper-voices; without --voice the voice track is silent.
"""
import hashlib
import json
import os
import subprocess
import sys
import wave

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
rng = np.random.default_rng(42)


# ---------------------------------------------------------------- helpers
def t2s(t):
    return int(round(t * SR))


def silence(dur):
    return np.zeros(t2s(dur))


def env_ad(n, a=0.005, d=0.3, curve=1.0):
    """Attack then exponential decay, n samples long."""
    t = np.arange(n) / SR
    att = np.clip(t / max(a, 1e-4), 0, 1)
    return att * np.exp(-np.maximum(t - a, 0) / max(d, 1e-4) * curve)


def fft_filter(x, lo=None, hi=None, order=2):
    """Gentle band-limit in the frequency domain (whole buffer)."""
    if len(x) == 0:
        return x
    n = len(x)
    X = np.fft.rfft(x, n * 2)
    f = np.fft.rfftfreq(n * 2, 1 / SR)
    g = np.ones_like(f)
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(X * g)[:n]


def sweep_noise(dur, f0, f1, bw=0.6, env=None, seed=0):
    """Noise through a band-pass whose centre glides from f0 to f1 (overlap-add of filtered frames)."""
    n = t2s(dur)
    r = np.random.default_rng(seed)
    noise = r.standard_normal(n + 2048)
    out = np.zeros(n + 2048)
    hop, size = 256, 1024
    win = np.hanning(size)
    f = np.fft.rfftfreq(size, 1 / SR)
    for start in range(0, n, hop):
        p = start / max(n - 1, 1)
        fc = f0 * (f1 / f0) ** p
        g = np.exp(-0.5 * (np.log2(np.maximum(f, 1) / fc) / bw) ** 2)
        seg = noise[start:start + size] * win
        out[start:start + size] += np.fft.irfft(np.fft.rfft(seg) * g, size) * win
    out = out[:n]
    if env is not None:
        out *= env
    return out / (np.max(np.abs(out)) + 1e-9)


def sine_glide(dur, f0, f1, curve="exp"):
    n = t2s(dur)
    t = np.linspace(0, 1, n)
    f = f0 * (f1 / f0) ** t if curve == "exp" else f0 + (f1 - f0) * t
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def bell(freq, dur, partials=((1, 1), (2.76, 0.35), (5.4, 0.12)), decay=0.6):
    n = t2s(dur)
    t = np.arange(n) / SR
    y = sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t / (decay / m ** 0.5)) for m, a in partials)
    return y * np.clip(t / 0.003, 0, 1)


def place(track, clip, t, gain=1.0, pan=0.0):
    """Add a mono clip into a stereo track at time t with equal-power pan (-1 left .. 1 right)."""
    i = t2s(t)
    if i < 0:
        clip = clip[-i:]
        i = 0
    j = min(i + len(clip), track.shape[1])
    if j <= i:
        return
    c = clip[: j - i] * gain
    a = (pan + 1) * np.pi / 4
    track[0, i:j] += c * np.cos(a)
    track[1, i:j] += c * np.sin(a)


def reverb(x, secs=1.8, mix=0.18, seed=3):
    """Stereo convolution reverb with a synthetic decaying-noise impulse response."""
    n = t2s(secs)
    r = np.random.default_rng(seed)
    t = np.arange(n) / SR
    out = np.zeros_like(x)
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-t * 6.9 / secs)
        ir = fft_filter(ir, lo=200, hi=6000)
        ir[: t2s(0.012)] = 0
        ir /= np.sqrt(np.sum(ir ** 2))
        L = len(x[ch]) + n
        size = 1 << (L - 1).bit_length()
        wet = np.fft.irfft(np.fft.rfft(x[ch], size) * np.fft.rfft(ir, size), size)[: len(x[ch])]
        out[ch] = x[ch] * (1 - mix) + wet * mix * 2.2
    return out


# ---------------------------------------------------------------- instruments
_pluck_cache = {}


def pluck(freq, dur=1.6, bright=0.55, decay=0.9985):
    """Karplus-Strong plucked string (a little sitar/santoor colour from the soft clip)."""
    key = (round(freq, 2), dur, bright)
    if key in _pluck_cache:
        return _pluck_cache[key]
    N = max(2, int(round(SR / freq)))
    r = np.random.default_rng(int(freq * 10))
    block = r.uniform(-1, 1, N)
    block = fft_filter(block, hi=SR * bright / 6)
    total = t2s(dur)
    blocks = [block]
    while len(blocks) * N < total:
        prev = blocks[-1]
        blocks.append(decay * 0.5 * (prev + np.roll(prev, 1)))
    y = np.concatenate(blocks)[:total]
    y = np.tanh(y * 1.6) / np.tanh(1.6)
    y *= np.clip(np.arange(total) / (SR * 0.002), 0, 1)
    y /= np.max(np.abs(y)) + 1e-9
    _pluck_cache[key] = y
    return y


def pad_chord(freqs, dur):
    n = t2s(dur)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.11):
            ff = f * 2 ** (det / 12)
            ph = rng.uniform(0, 1)
            y += 2 * ((t * ff + ph) % 1) - 1  # saw
    a = np.clip(t / 0.5, 0, 1) * np.clip((dur - t) / 0.4, 0, 1)
    return y * a / (len(freqs) * 3)


def bass_note(freq, dur):
    n = t2s(dur)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)
    return np.tanh(1.5 * y) * env_ad(n, 0.006, dur * 0.6) * np.clip((dur - t) / 0.03, 0, 1)


def dha(dur=0.45):
    """Dholak bass stroke: pitch-bent membrane."""
    y = sine_glide(dur, 150, 72) * env_ad(t2s(dur), 0.002, 0.16)
    click = fft_filter(rng.standard_normal(t2s(0.02)), lo=800, hi=4000) * env_ad(t2s(0.02), 0.0005, 0.006)
    y[: len(click)] += click * 0.4
    return y


def ta(dur=0.18):
    """Dholak treble slap."""
    n = t2s(dur)
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 440 * t) * 0.6 + np.sin(2 * np.pi * 690 * t) * 0.3
    noise = fft_filter(rng.standard_normal(n), lo=1200, hi=5000)
    return (tone * env_ad(n, 0.001, 0.05) + noise * env_ad(n, 0.001, 0.025) * 0.8)


def kick(dur=0.4):
    return sine_glide(dur, 120, 42) * env_ad(t2s(dur), 0.001, 0.12) * 1.2


def clap(dur=0.25):
    n = t2s(dur)
    base = fft_filter(rng.standard_normal(n), lo=900, hi=3500)
    e = np.zeros(n)
    for k, off in enumerate((0, 0.011, 0.022)):
        i = t2s(off)
        e[i:] += env_ad(n - i, 0.0005, 0.012 if k < 2 else 0.09)
    return base * e


def shaker(dur=0.09):
    n = t2s(dur)
    return fft_filter(rng.standard_normal(n), lo=6000, hi=14000) * env_ad(n, 0.012, 0.03)


# ---------------------------------------------------------------- music
def midi(m):
    return 440 * 2 ** ((m - 69) / 12)


# D major: I V vi IV (D A Bm G), and the "tension" turn vi IV I V.
CHORDS = {
    "D": [50, 54, 57], "A": [45, 49, 52], "Bm": [47, 50, 54], "G": [43, 47, 50],
}
MAIN = ["D", "A", "Bm", "G"]
TENSE = ["Bm", "G", "D", "A"]
# pluck arpeggio over each chord, sixteen 16ths a bar (None = rest); offsets in semitones above the chord root + 12
ARP = [0, 7, 12, 7, 16, None, 12, 7, 0, 7, 12, 14, 16, 14, 12, 7]
ARP_TENSE = [0, None, None, 7, 12, None, None, None, 0, None, None, 7, 14, None, 12, None]


def music(cfg, dur):
    bpm = cfg.get("bpm", 120)
    beat = 60 / bpm
    bar = beat * 4
    drop = cfg["drop"]
    outro = cfg.get("outro", dur - 6)
    stop = cfg.get("stopAt")
    end = dur
    tr = np.zeros((2, t2s(dur) + SR * 3))
    pads = np.zeros((2, tr.shape[1]))
    # bars before the drop (tension), aligned so a bar starts exactly at the drop
    first = drop - bar * int(np.ceil(drop / bar))
    t = first
    k = 0
    while t < end:
        main = t >= drop - 1e-6
        ending = t >= end - bar * 1.5
        name = (MAIN if main else TENSE)[k % 4]
        root = CHORDS[name][0]
        if stop is not None and stop <= t < drop - 1e-6:
            t += bar; k += 1
            continue
        bar_len = bar if not ending else (end - t)
        # pad
        p = pad_chord([midi(m + 12) for m in CHORDS[name]], bar_len + 0.3)
        place(pads, p, t, 0.11 if main else 0.09, 0.0)
        if ending:
            # final chord: one strum and a long ring, then stop the loop
            for i, m in enumerate(CHORDS[name] + [CHORDS[name][0] + 12]):
                place(tr, pluck(midi(m + 12), 3.0, 0.6), t + i * 0.035, 0.22, -0.3 + i * 0.2)
            place(tr, bass_note(midi(root - 12), min(3.0, bar_len)), t, 0.32)
            place(tr, dha(0.6), t, 0.5)
            break
        pat = ARP if main else ARP_TENSE
        for i, off in enumerate(pat):
            st = t + i * beat / 4
            if off is None or st >= end:
                continue
            if stop is not None and not main and st >= stop:
                continue
            g = (0.16 if main else 0.13) * (1.0 if i % 4 == 0 else 0.75)
            place(tr, pluck(midi(root + 12 + off), 1.2 if main else 2.0, 0.5 if main else 0.42), st, g, 0.35 if i % 2 else -0.25)
        if main:
            # bass: root on 1, fifth on the "and" of 2, root on 3, octave pickup
            for b_t, m, d in ((0, 0, beat * 1.4), (1.5, 7, beat * 0.9), (2, 0, beat * 1.4), (3.5, 12, beat * 0.4)):
                place(tr, bass_note(midi(root - 12 + m), d), t + b_t * beat, 0.34)
            # dholak groove: dha on 1, 2.5, 3 (+ 4.75 pickup); ta on 2, 4 and the offbeats
            for b_t in (0, 1.5, 2, 3.75):
                place(tr, dha(), t + b_t * beat, 0.55, -0.1)
            for b_t in (1, 3):
                place(tr, ta(), t + b_t * beat, 0.42, 0.15)
                place(tr, clap(), t + b_t * beat, 0.22, 0.0)
            for b_t in (0.5, 2.5, 3.25):
                place(tr, ta(), t + b_t * beat, 0.22, 0.25)
            for s in range(16):
                place(tr, shaker(), t + s * beat / 4, 0.07 if s % 2 else 0.11, 0.5)
            place(tr, kick(), t, 0.5)
            place(tr, kick(), t + 2 * beat, 0.4)
        else:
            # heartbeat in the tension section
            place(tr, kick(0.3), t, 0.22)
            place(tr, kick(0.3), t + beat * 0.6, 0.14)
            place(tr, kick(0.3), t + 2 * beat, 0.22)
            place(tr, kick(0.3), t + 2.6 * beat, 0.14)
        t += bar
        k += 1
    for ch in range(2):
        pads[ch] = fft_filter(pads[ch], lo=120, hi=2200)
    tr += pads
    # before the drop, the whole bed is darker
    pre = t2s(drop)
    dark = np.stack([fft_filter(tr[ch, :pre], hi=1800) for ch in range(2)])
    tr[:, :pre] = dark * 0.85
    if stop is not None:
        a, b = t2s(stop), t2s(drop)
        fade = t2s(0.06)
        tr[:, a:a + fade] *= np.linspace(1, 0, fade)
        tr[:, a + fade:b] = 0
    tr = reverb(tr, 1.6, 0.16)
    tr = tr[:, : t2s(dur)]
    tail = t2s(1.2)
    tr[:, -tail:] *= np.linspace(1, 0, tail) ** 2
    return tr


# ---------------------------------------------------------------- sound effects
def sfx(kind):
    if kind == "whoosh":
        d = 0.55
        e = np.sin(np.linspace(0, np.pi, t2s(d))) ** 2
        return sweep_noise(d, 300, 3500, 0.9, e, 1) * 0.8
    if kind == "swipe":
        d = 0.32
        e = np.sin(np.linspace(0, np.pi, t2s(d))) ** 1.5
        return sweep_noise(d, 900, 5000, 0.8, e, 2) * 0.7
    if kind == "riser":
        d = 1.6
        n = t2s(d)
        e = np.linspace(0, 1, n) ** 2.2
        y = sweep_noise(d, 400, 7000, 0.7, e, 3) * 0.6
        y += sine_glide(d, 180, 1400) * e * 0.25
        return y
    if kind == "impact":
        d = 1.6
        n = t2s(d)
        y = sine_glide(d, 70, 38) * env_ad(n, 0.002, 0.45) * 1.0
        y += fft_filter(rng.standard_normal(n), hi=900) * env_ad(n, 0.001, 0.18) * 0.6
        y += fft_filter(rng.standard_normal(n), lo=3000) * env_ad(n, 0.001, 0.35) * 0.18
        return np.tanh(y * 1.4)
    if kind == "shutter":
        d = 0.16
        n = t2s(d)
        y = np.zeros(n)
        for off, g in ((0, 1), (0.065, 0.7)):
            i = t2s(off)
            m = t2s(0.03)
            y[i:i + m] += fft_filter(rng.standard_normal(m), lo=1500, hi=9000) * env_ad(m, 0.0003, 0.006) * g
        return y
    if kind == "pop":
        d = 0.09
        return sine_glide(d, 520, 1100) * env_ad(t2s(d), 0.002, 0.03)
    if kind == "bubble":
        d = 0.14
        return sine_glide(d, 700, 1500) * env_ad(t2s(d), 0.003, 0.04) * 0.9
    if kind == "ping":
        return bell(1760, 0.5, decay=0.25) * 0.6
    if kind == "tick":
        d = 0.05
        n = t2s(d)
        return (np.sin(2 * np.pi * 2400 * np.arange(n) / SR) * env_ad(n, 0.0005, 0.01))
    if kind == "tap":
        d = 0.06
        n = t2s(d)
        return fft_filter(rng.standard_normal(n), lo=800, hi=5000) * env_ad(n, 0.0005, 0.008) + \
            np.sin(2 * np.pi * 1200 * np.arange(n) / SR) * env_ad(n, 0.0005, 0.012) * 0.5
    if kind == "beep":
        y = np.zeros(t2s(0.3))
        a = bell(1568, 0.28, ((1, 1), (2, 0.2)), 0.15)
        y[: len(a)] += a
        b = bell(2093, 0.2, ((1, 1), (2, 0.2)), 0.12)
        y[t2s(0.09): t2s(0.09) + len(b)] += b
        return y * 0.7
    if kind == "ding":
        y = np.zeros(t2s(1.2))
        for i, f in enumerate((1319, 1760)):
            b = bell(f, 1.0, decay=0.45)
            y[t2s(i * 0.11): t2s(i * 0.11) + len(b)] += b * (0.8 if i else 0.6)
        return y * 0.7
    if kind in ("success", "chime"):
        notes = (1175, 1480, 1760) if kind == "success" else (880, 1109, 1319, 1760)
        y = np.zeros(t2s(1.6))
        for i, f in enumerate(notes):
            b = bell(f, 1.2, decay=0.5)
            y[t2s(i * 0.08): t2s(i * 0.08) + len(b)] += b * 0.5
        return y * 0.8
    if kind == "upload":
        d = 0.7
        n = t2s(d)
        e = np.sin(np.linspace(0, np.pi, n))
        return sweep_noise(d, 600, 2600, 0.5, e, 5) * 0.35 + sine_glide(d, 400, 900) * e * 0.12
    if kind == "tapestop":
        d = 0.55
        n = t2s(d)
        y = sine_glide(d, 220, 30) * np.linspace(1, 0, n) ** 0.5
        y += sweep_noise(d, 2000, 150, 0.9, np.linspace(1, 0, n), 6) * 0.25
        return y * 0.8
    if kind == "sparkle":
        d = 1.0
        y = np.zeros(t2s(d))
        r = np.random.default_rng(9)
        for _ in range(14):
            f = r.uniform(2500, 6000)
            b = bell(f, 0.3, ((1, 1),), 0.08)
            i = t2s(r.uniform(0, d - 0.3))
            y[i:i + len(b)] += b * r.uniform(0.2, 0.5)
        return y
    if kind == "typing":
        d = 0.6
        y = np.zeros(t2s(d))
        r = np.random.default_rng(4)
        for k in range(7):
            n = t2s(0.03)
            c = fft_filter(r.standard_normal(n), lo=1500, hi=7000) * env_ad(n, 0.0004, 0.006)
            i = t2s(k * 0.085 + r.uniform(0, 0.02))
            y[i:i + n] += c * r.uniform(0.5, 1)
        return y
    if kind == "heart":
        d = 0.5
        n = t2s(d)
        y = sine_glide(d, 500, 900, "lin") * env_ad(n, 0.005, 0.1)
        return y * 0.6
    raise ValueError(kind)


# ---------------------------------------------------------------- voice
def read_wav(path):
    with wave.open(path) as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        y = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768
        if ch == 2:
            y = y.reshape(-1, 2).mean(axis=1)
    return y, sr


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    data = (x.T * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def voice_line(text, model, length_scale=0.95):
    cache = os.path.join(OUT, "vo-cache")
    os.makedirs(cache, exist_ok=True)
    key = hashlib.sha1(f"{os.path.basename(model)}|{length_scale}|{text}".encode()).hexdigest()[:16]
    raw = os.path.join(cache, key + ".wav")
    hi = os.path.join(cache, key + ".48k.wav")
    if not os.path.exists(hi):
        subprocess.run([sys.executable, "-W", "ignore", "-m", "piper", "-m", model, "--length-scale", str(length_scale),
                        "--sentence-silence", "0.12", "-f", raw], input=text.encode(), check=True, capture_output=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", "aresample=48000:resampler=soxr,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2",
                        "-ac", "1", hi], check=True)
    y, sr = read_wav(hi)
    assert sr == SR
    # trim silence at both ends
    idx = np.where(np.abs(y) > 0.01)[0]
    if len(idx):
        y = y[max(0, idx[0] - t2s(0.02)): idx[-1] + t2s(0.08)]
    return y / (np.max(np.abs(y)) + 1e-9) * 0.9


# ---------------------------------------------------------------- mix
def main():
    name = sys.argv[1]
    model = None
    if "--voice" in sys.argv:
        model = sys.argv[sys.argv.index("--voice") + 1]
    ad = json.load(open(os.path.join(OUT, name + ".json")))
    dur = ad["duration"]
    n = t2s(dur)

    mus = music(ad["music"], dur)[:, :n]

    fx = np.zeros((2, n))
    for c in ad["cues"]:
        pan = {"swipe": 0.3, "whoosh": -0.15, "tick": 0.1, "bubble": -0.1}.get(c["type"], 0.0)
        place(fx, sfx(c["type"]), c["t"], 0.5 * c.get("gain", 1), pan)
    fx = reverb(fx, 0.9, 0.12, seed=8)

    voice = np.zeros((2, n))
    if model:
        for line in ad["vo"]:
            y = voice_line(line["text"], model)
            end = line["t"] + len(y) / SR
            print(f"  vo {line['t']:6.2f}-{end:6.2f}  {line['text']}")
            place(voice, y, line["t"], 0.95, 0.0)

    # duck the music under the voice
    def smooth(x, win):
        """Centred moving average (running sum, so it stays fast on long tracks)."""
        c = np.concatenate([[0], np.cumsum(np.pad(x, (win // 2, win - win // 2), mode="edge"))])
        return (c[win:] - c[:-win])[: len(x)] / win

    lvl = smooth(np.abs(voice[0]), t2s(0.12))
    duck = smooth(1 - 0.45 * np.clip(lvl / 0.05, 0, 1), t2s(0.25))
    mus_ducked = mus * duck

    def norm(x, peak=0.89):
        return x / (np.max(np.abs(x)) + 1e-9) * peak

    music_gain, fx_gain = 0.6, 0.75
    full = mus_ducked * music_gain + fx * fx_gain + voice
    novo = mus * music_gain * 1.15 + fx * fx_gain
    scale = 0.89 / max(np.max(np.abs(full)), 1e-9)
    write_wav(os.path.join(OUT, name + ".full.wav"), full * scale)
    write_wav(os.path.join(OUT, name + ".novo.wav"), norm(novo))
    write_wav(os.path.join(OUT, name + ".music.wav"), norm(mus))
    write_wav(os.path.join(OUT, name + ".sfx.wav"), norm(fx))
    write_wav(os.path.join(OUT, name + ".voice.wav"), voice * scale)
    print(f"{name}: audio written ({dur}s)")


if __name__ == "__main__":
    main()
