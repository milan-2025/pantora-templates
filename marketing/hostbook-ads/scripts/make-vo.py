"""Voice-over for one ad, with Kokoro (open-weights TTS, runs offline on CPU).

    python make-vo.py <manifest.json> <out-dir> <model-dir>

Reads the ad's lines from the manifest (written by render.mjs), writes one
trimmed WAV per line to <out-dir>/vo/NN.wav and <out-dir>/vo.json with each
line's length, which the player then uses to size the scenes.
Lines are cached by text+voice+speed, so re-running only redoes changed lines.
"""
import hashlib
import json
import os
import re
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

man_path, out_dir, model_dir = sys.argv[1:4]
man = json.load(open(man_path))
os.makedirs(os.path.join(out_dir, "vo"), exist_ok=True)
k = Kokoro(os.path.join(model_dir, "kokoro-v1.0.onnx"), os.path.join(model_dir, "voices-v1.0.bin"))
voice, speed = man["voice"], float(man.get("speed", 1.0))
lang = "en-gb" if voice.startswith("b") else "en-us"

def trim(x, sr, thr=0.006, pad=0.03):
    idx = np.where(np.abs(x) > thr)[0]
    if not len(idx):
        return x
    a = max(0, idx[0] - int(pad * sr))
    b = min(len(x), idx[-1] + int(pad * sr))
    return x[a:b]

# words the voice gets wrong, spelled the way they should sound
SAY = {r"Booking\.com": "Booking dot com", r"\bcaretaker": "care taker", r"\bCA\b": "C.A."}

lines = {}
for ln in man["vo"]:
    say = ln["say"]
    for a, b in SAY.items():
        say = re.sub(a, b, say)
    key = hashlib.sha1(f"{voice}|{speed}|{say}".encode()).hexdigest()[:12]
    f = os.path.join(out_dir, "vo", f"{ln['i']:02d}-{key}.wav")
    if not os.path.exists(f):
        audio, sr = k.create(say, voice=voice, speed=speed, lang=lang)
        audio = trim(np.asarray(audio, dtype=np.float32), sr)
        peak = np.max(np.abs(audio)) or 1
        sf.write(f, audio / peak * 0.89, sr)
    info = sf.info(f)
    lines[ln["i"]] = {"dur": round(info.frames / info.samplerate, 3), "file": os.path.relpath(f, out_dir), "text": ln["text"]}
    print(f"  line {ln['i']:2d}: {lines[ln['i']]['dur']:5.2f}s  {say[:70]}")

json.dump({"voice": voice, "lines": lines}, open(os.path.join(out_dir, "vo.json"), "w"), indent=1)
