"""Voiceover: one WAV per script line, with Kokoro (offline TTS).

    python3 tools/make_vo.py [ad-id ...]

Needs `pip install kokoro-onnx soundfile` and the two model files (kokoro.onnx and voices.bin,
from github.com/thewh1teagle/kokoro-onnx releases, model-files-v1.0) in $KOKORO_DIR.
Writes build/<ad>/vo/NN.wav and build/<ad>/vo/durations.json.
"""
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KDIR = os.environ.get("KOKORO_DIR", ".")

# Words the English phonemizer gets wrong: phonemized form -> what we want.
FIX = {
    "sˈʌndʒiːt": "sˈʌŋɡiːt",   # sangeet (spelt "sangeet" -> sˈændʒiːt first)
    "sˈændʒiːt": "sˈʌŋɡiːt",
    "nˈæni": "nˈɑːni",          # Nani
    "bˈɪdɑːi": "bɪdˈaːi",       # bidaai
}


def main():
    scripts = json.load(open(os.path.join(HERE, "scripts.json")))
    only = set(sys.argv[1:])
    k = Kokoro(os.path.join(KDIR, "kokoro.onnx"), os.path.join(KDIR, "voices.bin"))
    for ad, s in scripts.items():
        if ad.startswith("_") or (only and ad not in only):
            continue
        out = os.path.join(HERE, "build", ad, "vo")
        os.makedirs(out, exist_ok=True)
        durs = []
        for i, line in enumerate(s["lines"]):
            ph = k.tokenizer.phonemize(line, "en-us")
            for a, b in FIX.items():
                ph = ph.replace(a, b)
            audio, sr = k.create(ph, voice=s["voice"], speed=s.get("speed", 1.0), is_phonemes=True)
            # trim silence at both ends
            idx = np.where(np.abs(audio) > 0.01)[0]
            if len(idx):
                audio = audio[max(0, idx[0] - 240): idx[-1] + 2400]
            sf.write(os.path.join(out, f"{i:02d}.wav"), audio, sr)
            durs.append(round(len(audio) / sr, 2))
        json.dump(durs, open(os.path.join(out, "durations.json"), "w"))
        print(ad, s["voice"], durs, "total", round(sum(durs), 1))


if __name__ == "__main__":
    main()
