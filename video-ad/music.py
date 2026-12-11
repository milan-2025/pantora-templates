"""Original soundtrack for the Pandora Wedding Planner video ad (1:07, 90 BPM, D major).

Everything is synthesized here with numpy, so there is nothing to license:
a tanpura-like drone, a soft pad, plucked-string arpeggios, a light dhol groove, bells on the brand reveal and end card.
Section changes land on the scene cuts in ad.html (one bar = 8/3 s).

    python3 music.py out.wav
"""
import sys
import wave

import numpy as np

SR = 44100
BPM = 90
BEAT = 60 / BPM
BAR = 4 * BEAT
# Scene cuts in ad.html, in bars from the start (one bar = 8/3 s). Change these with the scenes.
# chaos, reveal, dashboard, guests, budget, family, extras, offer, end card, (end)
CUTS = [0, 3, 5, 8, 11, 14, 17, 20, 23, 25]
CHAOS, REVEAL, FULL, END = 0.0, CUTS[1] * 8 / 3, CUTS[2] * 8 / 3, CUTS[-2] * 8 / 3
FAMILY = (CUTS[5] * 8 / 3, CUTS[6] * 8 / 3)
LENGTH = CUTS[-1] * 8 / 3 + 0.2
N = int(LENGTH * SR)
rng = np.random.default_rng(11)

L = np.zeros(N)
R = np.zeros(N)
SEND = np.zeros(N)  # reverb send (mono)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def add(sig, t0, gain=1.0, pan=0.0, send=0.0):
    i = int(t0 * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    lg, rg = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[i:i + len(sig)] += sig * gain * lg * 1.414
    R[i:i + len(sig)] += sig * gain * rg * 1.414
    SEND[i:i + len(sig)] += sig * gain * send


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def attack(t, a):
    return np.clip(t / a, 0, 1)


def pluck(f, dur=2.2):
    t = tt(dur)
    s = np.zeros_like(t)
    for h in range(1, 11):
        if h * f > 9000:
            break
        s += (1 / h ** 1.15) * np.sin(2 * np.pi * h * f * t + rng.uniform(0, 6.28)) * np.exp(-t * (1.8 + 0.95 * h))
    # a little sitar-like buzz: a faint upper partial that swells and fades
    s += 0.08 * np.sin(2 * np.pi * 3.01 * f * t) * (t / 0.08) * np.exp(-t / 0.08)
    return s * attack(t, 0.004) * 0.5


def pad(midis, dur, a=0.9, r=1.2):
    t = tt(dur + r)
    s = np.zeros_like(t)
    for m in midis:
        f = hz(m)
        for d in (-0.0018, 0, 0.0021):
            for h, amp in ((1, 1), (2, 0.3), (3, 0.12), (4, 0.05)):
                s += amp * np.sin(2 * np.pi * f * (1 + d) * h * t + rng.uniform(0, 6.28))
    env = attack(t, a) * np.clip((dur + r - t) / r, 0, 1)
    return s * env * (1 + 0.06 * np.sin(2 * np.pi * 0.25 * t)) / (len(midis) * 3)


def bell(f, dur=4.0):
    t = tt(dur)
    s = np.zeros_like(t)
    for ratio, amp, tau in ((1, 1, 2.2), (2.0, 0.5, 1.4), (2.76, 0.35, 0.9), (5.4, 0.2, 0.4), (8.93, 0.1, 0.2)):
        s += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / tau)
    return s * attack(t, 0.002) * 0.35


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def bandpass(x, lo, hi):
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    X[(fr < lo) | (fr > hi)] = 0
    return np.fft.irfft(X, len(x))


def dha():  # low dhol stroke
    t = tt(0.6)
    f = 55 + 95 * np.exp(-t / 0.035)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.2)
    s += 0.25 * bandpass(noise(0.6), 200, 1500) * np.exp(-t / 0.012)
    return s * 0.9


def ta():  # high dhol slap
    t = tt(0.25)
    s = 0.6 * np.sin(2 * np.pi * 430 * t) * np.exp(-t / 0.05)
    s += 0.5 * bandpass(noise(0.25), 1500, 6000) * np.exp(-t / 0.02)
    return s * 0.5


def shaker():
    t = tt(0.08)
    return bandpass(noise(0.08), 5000, 14000) * attack(t, 0.01) * np.exp(-t / 0.02) * 0.25


def tick():
    t = tt(0.05)
    return np.sin(2 * np.pi * 2200 * t) * np.exp(-t / 0.008) * 0.4


def boom():
    t = tt(2.5)
    f = 42 + 60 * np.exp(-t / 0.08)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.9) * attack(t, 0.003)


# ---------------------------------------------------------------- score
CHORDS = [  # D, Bm, G, A: bass, pad tones, arpeggio tones
    (38, [50, 57, 62, 66], [62, 66, 69, 74]),
    (35, [47, 54, 59, 62], [59, 62, 66, 71]),
    (31, [43, 50, 55, 59], [62, 67, 71, 74]),
    (33, [45, 52, 57, 61], [61, 64, 69, 73]),
]
ARP = [0, 1, 2, 3, 2, 1, 2, 3]

bars = int(np.ceil(LENGTH / BAR))
for b in range(bars):
    t0 = b * BAR
    bass, padn, arp = CHORDS[b % 4]
    if t0 >= END - 0.01:  # end card: settle on D
        bass, padn, arp = CHORDS[0]
    intro = t0 < REVEAL - 0.01
    full = FULL - 0.01 <= t0 < END - 0.01
    family = FAMILY[0] - 0.01 <= t0 < FAMILY[1] - 0.01

    # pad
    if t0 < END - 0.01:
        add(pad(padn, BAR), t0, gain=0.10 if intro else 0.13, send=0.5)
    # bass note (from the reveal on)
    if REVEAL - 0.01 <= t0 < END - 0.01:
        add(pluck(hz(bass + 12), 2.6) * 1.2, t0, gain=0.55, send=0.1)
        add(pluck(hz(bass + 12), 2.0) * 0.8, t0 + 5 * BEAT / 2, gain=0.35, send=0.1)
    # arpeggio: quarter notes in the intro, eighths after the reveal
    if t0 < END - 0.01:
        step = BEAT if intro else BEAT / 2
        n = 4 if intro else 8
        for k in range(n):
            note = arp[ARP[k] if not intro else k]
            if intro and t0 >= REVEAL - 1.0:
                continue
            add(pluck(hz(note)), t0 + k * step, gain=0.30 if intro else 0.26, pan=-0.35 if k % 2 else 0.35, send=0.35)
            if family and k % 2 == 0:
                add(pluck(hz(note + 12), 1.4), t0 + k * step + BEAT / 4, gain=0.12, pan=0.6, send=0.5)
    # the "chaos" scene: a ticking clock that grows louder
    if CHAOS - 0.01 <= t0 < REVEAL - 1.0:
        for k in range(8):
            tk = t0 + k * BEAT / 2
            if tk < REVEAL - 0.8:
                add(tick(), tk, gain=0.10 + 0.25 * (tk - CHAOS) / (REVEAL - CHAOS - 1), pan=0.2 if k % 2 else -0.2)
    # dhol groove
    if full:
        for k in (0, 3, 6):
            add(dha(), t0 + k * BEAT / 2, gain=0.55 if k == 0 else 0.42)
        for k in (2, 4, 7):
            add(ta(), t0 + k * BEAT / 2, gain=0.30, pan=0.25, send=0.1)
        for k in range(16):
            add(shaker(), t0 + k * BEAT / 4, gain=0.55 if k % 4 == 2 else 0.3, pan=-0.4)

# drone under everything (D2, A2, D3), slowly shimmering
t = np.arange(N) / SR
drone = np.zeros(N)
for f, a in ((hz(38), 1), (hz(45), 0.7), (hz(50), 0.6)):
    for h in range(1, 7):
        lfo = 0.5 + 0.5 * np.sin(2 * np.pi * (0.07 + 0.03 * h) * t + h)
        drone += a * (1 / h) * lfo * np.sin(2 * np.pi * f * h * t)
drone *= np.clip(t / 3, 0, 1) * np.clip((LENGTH - t) / 3, 0, 1) * 0.022
dip = (t > REVEAL - 0.5) & (t < REVEAL)
drone[dip] *= np.linspace(1, 0.2, np.sum(dip))
L += drone
R += drone

# riser into the brand reveal
rt = tt(1.4)
rise = bandpass(noise(1.4), 800, 9000) * (rt / 1.4) ** 2.5 * 0.35
rise += 0.15 * np.sin(2 * np.pi * np.cumsum(180 + 500 * (rt / 1.4) ** 2) / SR) * (rt / 1.4) ** 2
add(rise, REVEAL - 1.4, send=0.4)

# hits: reveal, end card
for at in (REVEAL, END):
    add(boom(), at, gain=0.45)
    add(bell(hz(74)), at, gain=0.8, pan=-0.2, send=0.8)
    add(bell(hz(81)), at + 0.02, gain=0.5, pan=0.3, send=0.8)
    add(bell(hz(86)), at + BEAT, gain=0.35, pan=0.1, send=0.8)
# end card: a last slow arpeggio over a held D chord
add(pad([50, 57, 62, 66, 69], 4.0, a=0.4, r=1.5), END, gain=0.16, send=0.6)
for k, m in enumerate([62, 66, 69, 74]):
    add(pluck(hz(m), 3.0), END + 0.67 + k * BEAT, gain=0.28, pan=-0.3 + 0.12 * k, send=0.6)
add(bell(hz(74), 4), END + 3.33, gain=0.5, send=0.9)
# small bells on each scene change after the reveal
for at in [c * 8 / 3 for c in CUTS[3:-2]]:
    add(bell(hz(86), 2.5), at, gain=0.16, pan=0.4, send=0.7)

# ---------------------------------------------------------------- reverb (stereo, from one send)
def ir(seed):
    r = np.random.default_rng(seed)
    n = int(2.4 * SR)
    x = r.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.55)
    return bandpass(x, 150, 7000) * 0.06


size = 1 << int(np.ceil(np.log2(N + int(2.4 * SR))))
S = np.fft.rfft(SEND, size)
L += np.fft.irfft(S * np.fft.rfft(ir(1), size), size)[:N]
R += np.fft.irfft(S * np.fft.rfft(ir(2), size), size)[:N]

# ---------------------------------------------------------------- master
mix = np.stack([L, R], axis=1)
fade = np.clip((LENGTH - t) / 2.5, 0, 1)[:, None] * np.clip(t / 0.05, 0, 1)[:, None]
mix *= fade
mix /= np.max(np.abs(mix)) + 1e-9
mix = np.tanh(mix * 1.4) / np.tanh(1.4) * 0.89  # gentle limiting, peaks near -1 dBFS

out = sys.argv[1] if len(sys.argv) > 1 else 'music.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, f'{LENGTH:.2f}s')
