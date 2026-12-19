"""Build one LeadFlow ad: voiceover -> timeline -> frames -> audio stems -> MP4s + captions.

usage: python3 build.py ../src/ad1-leads-go-cold.html [--stills 1,5,9] [--audio-only] [--voices DIR]

Outputs in ../out/<name>/:
  <name>.mp4                  video with voiceover + music + sound effects
  <name>-no-voiceover.mp4     video with music + sound effects only
  <name>.srt                  captions of the voiceover
  stems/voiceover.mp3, stems/music.mp3, stems/sfx.mp3   separate tracks to re-mix in any editor
"""
import argparse, hashlib, json, os, re, subprocess, sys, wave
from html.parser import HTMLParser
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

sys.path.insert(0, str(Path(__file__).parent))
import audio as A  # noqa: E402
from vo import spoken, synth  # noqa: E402

HERE = Path(__file__).parent
VO_LEAD = 0.35   # voice starts this long after its scene starts
VO_TAIL = 0.55   # breathing room after the line before the next scene


class Scenes(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scenes, self.body = [], {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "body":
            self.body = a
        if tag == "section" and "scene" in (a.get("class") or "").split():
            self.scenes.append(a)


def read_wav(p):
    with wave.open(str(p)) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    if sr != A.SR:
        g = np.gcd(sr, A.SR)
        x = resample_poly(x, A.SR // g, sr // g)
    return x


def trim(x, db=-42, keep=0.05):
    """Cut the silence the voice model leaves before and after a line."""
    loud = np.flatnonzero(np.abs(x) > np.max(np.abs(x)) * 10 ** (db / 20))
    if not len(loud):
        return x
    k = int(keep * A.SR)
    return x[max(0, loud[0] - k):loud[-1] + k]


def write_wav(p, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(A.SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def parse_cues(s):
    """'whoosh@0; ding@1.2*0.6; ticks@0.2:12:0.15' -> [(name, time, args, gain)]"""
    out = []
    for part in filter(None, (p.strip() for p in (s or "").split(";"))):
        m = re.fullmatch(r"(\w+)@([\d.]+)((?::[\d.]+)*)(?:\*([\d.]+))?", part)
        if not m:
            raise SystemExit(f"bad sfx cue: {part}")
        args = [float(v) for v in m.group(3).split(":")[1:]]
        out.append((m.group(1), float(m.group(2)), args, float(m.group(4) or 1)))
    return out


def srt_time(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def captions(lines):
    """Split each voice line into sentence-sized captions, timed by character share."""
    cues = []
    for text, start, dur in lines:
        parts = [p for p in re.split(r"(?<=[.?!])\s+", text) if p]
        # join very short sentences to the next one
        merged = []
        for p in parts:
            if merged and len(merged[-1]) < 22:
                merged[-1] += " " + p
            else:
                merged.append(p)
        total = sum(len(p) for p in merged)
        t = start
        for p in merged:
            d = dur * len(p) / total
            cues.append((t, t + d, p))
            t += d
    out = []
    for i, (a, b, p) in enumerate(cues, 1):
        words, rows, cur = p.split(), [], ""
        for w in words:  # wrap at ~42 characters
            if len(cur) + len(w) + 1 > 42 and cur:
                rows.append(cur)
                cur = w
            else:
                cur = (cur + " " + w).strip()
        rows.append(cur)
        out.append(f"{i}\n{srt_time(a)} --> {srt_time(b)}\n" + "\n".join(rows) + "\n")
    return "\n".join(out)


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *map(str, args)], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("page")
    ap.add_argument("--stills")
    ap.add_argument("--audio-only", action="store_true")
    ap.add_argument("--voices", default=os.environ.get("PIPER_VOICES", str(HERE / "voices")))
    o = ap.parse_args()

    page = Path(o.page).resolve()
    name = page.stem
    out = HERE.parent / "out" / name
    cache = HERE / ".cache" / name
    out.mkdir(parents=True, exist_ok=True)
    cache.mkdir(parents=True, exist_ok=True)

    P = Scenes()
    P.feed(page.read_text())
    cfg = P.body
    voice = Path(o.voices) / (cfg.get("data-voice", "en_US-ryan-high") + ".onnx")
    ls = float(cfg.get("data-ls", "1.0"))

    # 1. voiceover per scene (cached by text + voice)
    vo = []
    for i, sc in enumerate(P.scenes):
        text = (sc.get("data-vo") or "").strip()
        if not text:
            vo.append(None)
            continue
        h = hashlib.sha1(f"{voice.name}|{ls}|{spoken(text)}".encode()).hexdigest()[:12]
        wav = cache / f"vo{i:02d}-{h}.wav"
        if not wav.exists():
            synth(text, wav, voice, ls)
        x = trim(read_wav(wav))
        vo.append((text, x))

    # 2. timeline: each scene lasts for its line (or its data-min, whichever is longer)
    scenes, t = [], 0.0
    for sc, v in zip(P.scenes, vo):
        lead = float(sc.get("data-vo-at", VO_LEAD))
        need = (lead + len(v[1]) / A.SR + VO_TAIL) if v else 0
        d = round(max(float(sc.get("data-min", 3)), need), 3)
        scenes.append({"start": round(t, 3), "dur": d, "vo_at": lead})
        t += d
    total = round(t, 3)
    timeline = {"scenes": scenes, "total": total}
    (cache / "timeline.json").write_text(json.dumps(timeline, indent=1))
    print(f"{name}: {len(scenes)} scenes, {total:.1f}s")
    for i, (s, v) in enumerate(zip(scenes, vo)):
        print(f"  {i + 1:2d}  {s['start']:6.2f}s  {s['dur']:5.2f}s  {v[0][:70] if v else '-'}")

    if o.stills:
        subprocess.run(["node", str(HERE / "render.cjs"), str(page), str(cache / "timeline.json"), "-", "--stills", o.stills,
                        "--dir", str(cache / "stills")], check=True)
        return

    # 3. frames -> silent video
    silent = cache / "video.mp4"
    if not o.audio_only:
        subprocess.run(["node", str(HERE / "render.cjs"), str(page), str(cache / "timeline.json"), str(silent)], check=True)

    # 4. audio stems
    n = int(total * A.SR)
    vtrack = np.zeros((n, 2))
    sfx = np.zeros((n, 2))
    duck = np.ones(n)
    cap_lines = []
    for s, v in zip(scenes, vo):
        if v:
            at = s["start"] + s["vo_at"]
            x = A.norm(v[1], 0.89)
            A.place(vtrack, A.st(x), at)
            cap_lines.append((v[0], at, len(x) / A.SR))
            a, b = int((at - 0.12) * A.SR), int((at + len(x) / A.SR + 0.05) * A.SR)
            duck[max(0, a):min(n, b)] = 0.42
    # smooth the ducking curve (attack ~120 ms, release ~350 ms)
    k = int(0.25 * A.SR)
    duck = np.convolve(np.pad(duck, (k, k), mode="edge"), np.ones(k) / k, "same")[k:-k]

    for sc, s in zip(P.scenes, scenes):
        for nm, at, args, g in parse_cues(sc.get("data-sfx")):
            A.place(sfx, A.SFX[nm](*args), s["start"] + at, g)
    sfx = A.reverb(sfx, 0.7, 0.12)

    mus = A.music(total, bpm=float(cfg.get("data-bpm", 104)), key=int(cfg.get("data-key", 60)),
                  drop=float(scenes[int(cfg.get("data-drop", 1))]["start"]) if cfg.get("data-drop", "1") != "0" else 0,
                  intro=cfg.get("data-intro", "soft"), seed=int(cfg.get("data-seed", 1)))
    mus = A.norm(mus, 1) * 0.36
    sfx = sfx * 0.55

    full = vtrack + mus * duck[:, None] * 0.82 + sfx * 0.85
    novo = mus + sfx
    for nm_, x in (("voiceover", vtrack), ("music", mus), ("sfx", sfx), ("mix", full), ("mix-novo", novo)):
        write_wav(cache / f"{nm_}.wav", x)
    (out / f"{name}.srt").write_text(captions(cap_lines))

    stems = out / "stems"
    stems.mkdir(exist_ok=True)
    for nm_ in ("voiceover", "music", "sfx"):
        ff("-i", cache / f"{nm_}.wav", "-c:a", "libmp3lame", "-b:a", "160k", stems / f"{nm_}.mp3")

    # 5. mux, loudness to -14 LUFS (social video norm), true peak -1.5 dB
    norm = "loudnorm=I=-14:TP=-1.5:LRA=11"
    ff("-i", silent, "-i", cache / "mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", norm, "-ar", "48000",
       "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out / f"{name}.mp4")
    ff("-i", silent, "-i", cache / "mix-novo.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", norm, "-ar", "48000",
       "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out / f"{name}-no-voiceover.mp4")
    print("wrote", out)


if __name__ == "__main__":
    main()
