#!/usr/bin/env python3
"""Builds the sound track for one HostBook ad: sound effects and/or a voiceover, timed to the animation.

Called by render.cjs (`--sfx`, `--voice`), which reads the cue lists (window.SFX, window.VO) out of the ad's
page and writes them to a JSON file. Usable on its own too:

  python3 audio.py cues.json out.wav --sfx --voice [--voice-model en_GB-cori-high] [--voice-dir DIR] [--sfx-dir DIR]

Sound effects are synthesised here (nothing to license). Put a WAV/MP3 named after an effect (pop.wav, chime.mp3 …)
in --sfx-dir to use your own instead. The voiceover is read by Piper (offline text-to-speech, `pip install piper-tts`)
unless a recording named after the line's id is in --voice-dir/<ad-name>/ (01-hook.wav, 02-checkin.m4a …).
Needs numpy and ffmpeg.
"""
import argparse, json, math, os, subprocess, sys, tempfile
import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)


# ---------- sound effects (mono float arrays at SR) ----------

def t_axis(dur):
    return np.arange(int(dur * SR)) / SR

def decay(dur, tau, attack=0.002):
    t = t_axis(dur)
    return np.minimum(1, t / attack) * np.exp(-t / tau)

def onepole_sweep(x, cutoffs):
    """Low-pass filter whose cutoff (Hz) changes per sample."""
    y = np.zeros_like(x)
    a = 1 - np.exp(-2 * math.pi * np.asarray(cutoffs) / SR)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y

def highpass(x, f):
    lp = onepole_sweep(x, np.full(len(x), f))
    return x - lp

def bell(f, dur=1.0, tau=0.35, partials=((1, 1), (2.0, .35), (3.01, .18), (4.2, .08))):
    t = t_axis(dur)
    out = sum(a * np.sin(2 * math.pi * f * m * t) * np.exp(-t / (tau / m ** 0.6)) for m, a in partials)
    return out * np.minimum(1, t / 0.003)

def place(*parts):
    """[(offset_s, signal)] → one signal."""
    n = max(int(o * SR) + len(s) for o, s in parts)
    out = np.zeros(n)
    for o, s in parts:
        i = int(o * SR)
        out[i:i + len(s)] += s
    return out

def sfx_whoosh(dur=0.55):
    n = int(dur * SR)
    k = np.linspace(0, 1, n)
    cut = 250 + 3200 * np.sin(math.pi * k) ** 2
    x = onepole_sweep(rng.standard_normal(n), cut)
    x = highpass(x, 120) * np.sin(math.pi * k) ** 2
    return x / np.abs(x).max() * 0.55

def sfx_swish():
    return sfx_whoosh(0.32) * 0.8

def sfx_pop(pitch=1.0):
    t = t_axis(0.12)
    f = (900 * pitch) * np.exp(-t * 9) + 380 * pitch
    s = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.035)
    return s * 0.6

def sfx_thunk():
    return sfx_pop(0.45) * 1.1

def sfx_tap():
    t = t_axis(0.06)
    s = (np.sin(2 * math.pi * 1250 * t) + 0.4 * np.sin(2 * math.pi * 2600 * t)) * np.exp(-t / 0.012)
    click = np.zeros_like(t)
    click[:120] = rng.standard_normal(120) * np.linspace(1, 0, 120)
    return (s * 0.35 + highpass(click, 2000) * 0.5)

def sfx_tick():
    n = int(0.03 * SR)
    x = highpass(rng.standard_normal(n), 2500) * np.exp(-np.arange(n) / (0.004 * SR))
    body = np.sin(2 * math.pi * rng.uniform(1700, 2300) * t_axis(0.03)) * np.exp(-t_axis(0.03) / 0.006)
    return (x * 0.35 + body * 0.18)

def sfx_chime():
    return place((0, bell(1318.5, 1.2, 0.4)), (0.09, bell(1975.5, 1.4, 0.5))) * 0.28

def sfx_coin():
    p = ((1, 1), (2.76, .5), (5.4, .25), (8.9, .1))
    return place((0, bell(2093, 0.9, 0.18, p)), (0.07, bell(2637, 1.0, 0.25, p))) * 0.22

def sfx_notify():
    p = ((1, 1), (4.0, .25), (9.9, .05))
    return place((0, bell(880, 0.6, 0.12, p)), (0.11, bell(1318.5, 0.8, 0.16, p))) * 0.32

def sfx_strike():
    n = int(0.2 * SR)
    k = np.linspace(0, 1, n)
    x = onepole_sweep(rng.standard_normal(n), 2500 + 3500 * k)
    x = highpass(x, 900) * np.sin(math.pi * k) ** 0.7
    return x / np.abs(x).max() * 0.35

def sfx_stamp():
    t = t_axis(0.4)
    f = 95 * np.exp(-t * 6) + 45
    boom = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09)
    slap = onepole_sweep(rng.standard_normal(len(t)), np.full(len(t), 1800)) * np.exp(-t / 0.015)
    return boom * 0.8 + slap * 0.9

def sfx_paper():
    dur = 0.75
    n = int(dur * SR)
    k = np.linspace(0, 1, n)
    x = onepole_sweep(rng.standard_normal(n), 1500 + 2500 * k)
    x = highpass(x, 400) * (0.6 + 0.4 * np.sin(2 * math.pi * 28 * t_axis(dur))) * np.sin(math.pi * k) ** 0.6
    return x / np.abs(x).max() * 0.3

def sfx_swell():
    """Warm chord under the end card."""
    dur = 2.6
    t = t_axis(dur)
    amp = np.minimum(1, t / 0.35) * np.exp(-np.maximum(0, t - 0.35) / 1.1)
    chord = sum(np.sin(2 * math.pi * f * t) + 0.25 * np.sin(4 * math.pi * f * t) for f in (523.25, 659.25, 783.99, 1046.5))
    shimmer = place((0, bell(2093, dur, 0.6) * 0.25), (0.12, bell(2637, dur - 0.2, 0.6) * 0.2))[: len(t)]
    return chord / 4 * amp * 0.4 + shimmer * 0.5

SFX = {
    "whoosh": sfx_whoosh, "swish": sfx_swish, "pop": sfx_pop, "thunk": sfx_thunk, "tap": sfx_tap, "tick": sfx_tick,
    "chime": sfx_chime, "coin": sfx_coin, "notify": sfx_notify, "strike": sfx_strike, "stamp": sfx_stamp,
    "paper": sfx_paper, "swell": sfx_swell,
}


# ---------- loading audio files through ffmpeg ----------

def load(path, filters=None):
    cmd = ["ffmpeg", "-v", "error", "-i", path]
    if filters:
        cmd += ["-af", filters]
    cmd += ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, check=True, capture_output=True).stdout, dtype=np.float32).astype(np.float64)

def find_file(folder, stem):
    if not folder:
        return None
    for ext in (".wav", ".mp3", ".m4a", ".aac", ".ogg", ".flac"):
        p = os.path.join(folder, stem + ext)
        if os.path.exists(p):
            return p
    return None

def ensure_voice(model, cache):
    onnx = os.path.join(cache, model + ".onnx")
    if not os.path.exists(onnx):
        os.makedirs(cache, exist_ok=True)
        print(f"downloading voice {model} …", file=sys.stderr)
        subprocess.run([sys.executable, "-m", "piper.download_voices", model, "--download-dir", cache], check=True)
    return onnx

def speak(text, onnx, length_scale, out):
    subprocess.run([sys.executable, "-m", "piper", "-m", onnx, "-f", out, "--length-scale", str(length_scale), "--sentence-silence", "0.12",
                    "--noise-w-scale", "0.4"],  # steadier timing from run to run
                   input=text.encode(), check=True, capture_output=True)


# ---------- mixing ----------

def build(cues, args):
    dur = cues["duration"]
    n = int(dur * SR) + SR
    sfx_bus = np.zeros(n)
    vo_bus = np.zeros(n)

    if args.sfx:
        cache = {}
        for cue in cues.get("sfx", []):
            t, name = cue[0], cue[1]
            gain = cue[2] if len(cue) > 2 else 1.0
            pitch = cue[3] if len(cue) > 3 else 1.0
            key = (name, pitch)
            if key not in cache:
                own = find_file(args.sfx_dir, name)
                if own:
                    cache[key] = load(own)
                elif name == "pop":
                    cache[key] = sfx_pop(pitch)
                elif name in SFX:
                    cache[key] = SFX[name]()
                else:
                    raise SystemExit(f"unknown sound effect '{name}'")
            s = cache[key] * gain
            i = int(t * SR)
            if i < n:
                sfx_bus[i:i + len(s)] += s[: n - i]

    if args.voice:
        lines = cues.get("vo", [])
        own_dir = os.path.join(args.voice_dir, cues["name"]) if args.voice_dir else None
        onnx = None
        tmp = tempfile.mkdtemp()
        for k, line in enumerate(lines):
            start = line["t"]
            end = lines[k + 1]["t"] - 0.15 if k + 1 < len(lines) else dur - 0.2
            slot = end - start
            path = find_file(own_dir, line["id"])
            source = "recording"
            if not path:
                onnx = onnx or ensure_voice(args.voice_model, args.voice_cache)
                path = os.path.join(tmp, line["id"] + ".wav")
                speak(line.get("say", line["text"]), onnx, args.length_scale, path)
                source = "piper"
            clean = "highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=90:makeup=2,loudnorm=I=-16:TP=-2"
            v = load(path, clean)
            length = len(v) / SR
            if length > slot:
                tempo = min(length / slot, 1.2)
                v = load(path, f"atempo={tempo:.3f}," + clean)
                note = f"sped up ×{tempo:.2f}"
                if len(v) / SR > slot + 0.05:
                    note += f", still {len(v) / SR - slot:.1f}s over its slot"
            else:
                note = ""
            print(f"  [{cues['name']}] {line['id']:<14} {source:<9} {length:4.1f}s in a {slot:4.1f}s slot {note}", file=sys.stderr)
            i = int(start * SR)
            vo_bus[i:i + len(v)] += v[: n - i]

    # Duck the effects under the voice (about −8 dB while someone is talking).
    if args.voice and args.sfx:
        env = np.abs(vo_bus)
        win = int(0.15 * SR)
        env = np.convolve(env, np.ones(win) / win, mode="same")
        env = np.clip(env / (env.max() or 1) * 3, 0, 1)
        sfx_bus *= 1 - 0.6 * env

    mix = vo_bus * 1.0 + sfx_bus * (0.7 if args.voice else 1.0)
    mix = mix[: int(dur * SR)]
    # Short fade at the very end; loudness is set in write_wav.
    f = int(0.4 * SR)
    mix[-f:] *= np.linspace(1, 0, f)
    return mix

def write_wav(path, mono, lufs=-14.0):
    """Two-pass loudness normalisation to `lufs` (−14 is what Instagram, Facebook and YouTube play at), peaks under −1.5 dBTP."""
    stereo = np.repeat(mono[:, None], 2, axis=1).astype(np.float32).tobytes()
    raw = ["ffmpeg", "-v", "info", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
    target = f"I={lufs}:TP=-1.5:LRA=11"
    log = subprocess.run(raw + ["-af", f"loudnorm={target}:print_format=json", "-f", "null", "-"],
                         input=stereo, check=True, capture_output=True).stderr.decode()
    m = json.loads(log[log.rindex("{"): log.rindex("}") + 1])
    measured = (f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
                f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(raw[:2] + ["error"] + raw[3:] + ["-y", "-af", f"loudnorm={target}{measured},alimiter=limit=0.84:level=false",
                   "-ar", str(SR), "-c:a", "pcm_s16le", path], input=stereo, check=True)

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cues")
    ap.add_argument("out")
    ap.add_argument("--sfx", action="store_true")
    ap.add_argument("--voice", action="store_true")
    ap.add_argument("--voice-model", default="en_GB-cori-high")
    ap.add_argument("--voice-cache", default=os.path.join(HERE, ".voices"))
    ap.add_argument("--voice-dir")
    ap.add_argument("--sfx-dir")
    ap.add_argument("--length-scale", type=float, default=1.0, help="Piper speaking speed: below 1 is faster")
    a = ap.parse_args()
    with open(a.cues) as fh:
        cues = json.load(fh)
    write_wav(a.out, build(cues, a))
