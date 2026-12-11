"""Voiceover lines → WAV files, with the open Kokoro TTS model (runs offline once downloaded).

Usage (sound.mjs calls this for you):
  .venv/bin/python voice.py --voice af_heart --out DIR < lines.json
lines.json: [{"id": "ad-qr-1", "text": "...", "speed": 1.0, "lang": "en-us"}, ...]
A word can carry its own pronunciation in IPA: "Sangeet{sˈʌŋɡiːt}" is spoken as written in the braces.
Writes DIR/<id>.wav (24 kHz mono). The model (~325 MB) and voices are downloaded once from Hugging Face into .cache/kokoro/.
Setup: python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile
"""
import argparse, json, re, sys, urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HF = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/"
CACHE = Path(__file__).resolve().parent / ".cache" / "kokoro"


def fetch(rel: str) -> Path:
    dest = CACHE / rel
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        print(f"Downloading {rel} …", file=sys.stderr)
        tmp = dest.with_suffix(dest.suffix + ".part")
        urllib.request.urlretrieve(HF + rel, tmp)
        tmp.rename(dest)
    return dest


def voices_file(names: list[str]) -> Path:
    # kokoro-onnx wants one .npz of voices; Hugging Face has one raw float32 [510, 1, 256] file per voice.
    out = CACHE / ("voices-" + "-".join(sorted(names)) + ".npz")
    if not out.exists():
        arrays = {n: np.fromfile(fetch(f"voices/{n}.bin"), dtype=np.float32).reshape(-1, 1, 256) for n in names}
        np.savez(out, **arrays)
    return out


WORD_IPA = re.compile(r"([^\s{}]+)\{([^}]+)\}")


def phonemes_for(tts: Kokoro, text: str, lang: str) -> str:
    """Phonemize the line, then swap in the IPA given for any Word{ipa}."""
    plain = WORD_IPA.sub(r"\1", text)
    ph = tts.tokenizer.phonemize(plain, lang)
    for word, ipa in WORD_IPA.findall(text):
        auto = tts.tokenizer.phonemize(re.sub(r"\W", "", word), lang).strip()
        if auto and auto in ph:
            ph = ph.replace(auto, ipa, 1)
        else:
            print(f"warning: could not place the pronunciation of {word!r} ({auto!r} not in {ph!r})", file=sys.stderr)
    return ph


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="af_heart", help="Kokoro voice, e.g. af_heart, af_bella, bf_emma, am_michael, hf_alpha (Hindi)")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    lines = json.load(sys.stdin)
    voices = sorted({l.get("voice", args.voice) for l in lines})
    tts = Kokoro(str(fetch("onnx/model.onnx")), str(voices_file(voices)))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for l in lines:
        lang = l.get("lang", "en-us")
        audio, sr = tts.create(phonemes_for(tts, l["text"], lang), voice=l.get("voice", args.voice), speed=l.get("speed", 1.0), lang=lang, is_phonemes=True)
        sf.write(out / f"{l['id']}.wav", audio, sr)
        print(f"{l['id']}: {len(audio) / sr:.2f}s  {l['text']}", file=sys.stderr)


if __name__ == "__main__":
    main()
