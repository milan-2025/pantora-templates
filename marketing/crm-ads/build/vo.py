"""Voiceover: turn on-screen script lines into speech with Piper (offline neural TTS)."""
import json, re, subprocess, sys, wave
from pathlib import Path

# Display text -> how the voice should say it. Captions keep the display text.
SAY = [
    (r"LeadFlow", "Lead Flow"),
    (r"\bCRM\b", "C R M"),
    (r"\bCSV\b", "C S V"),
    (r"\bKYC\b", "K Y C"),
    (r"\bUPI\b", "U P I"),
    (r"₹499", "four ninety-nine rupees"),
    (r"₹999", "nine ninety-nine rupees"),
    (r"14-day", "fourteen-day"),
    (r"\b14\b", "fourteen"),
    (r"(\d{1,2}):00 ?(A|P)M", r"\1 \2 M"),
    (r"(\d{1,2}):(\d{2}) ?AM", r"\1 \2 A M"),
    (r"(\d{1,2}):(\d{2}) ?PM", r"\1 \2 P M"),
    (r"(\d{1,2}):00", r"\1 o'clock"),
    (r"(\d{1,2}):(\d{2})", r"\1 \2"),
    (r"(\d{1,2}) ?AM\b", r"\1 A M"),
    (r"(\d{1,2}) ?PM\b", r"\1 P M"),
    (r" — ", ", "),
    (r"—", ", "),
]

def spoken(text: str) -> str:
    for pat, rep in SAY:
        text = re.sub(pat, rep, text)
    return text

def synth(text: str, out: Path, voice: Path, length_scale: float = 1.0) -> float:
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [sys.executable, "-m", "piper", "-m", str(voice), "-f", str(out),
         "--length-scale", str(length_scale), "--sentence-silence", "0.18",
         "--noise-scale", "0.6", "--noise-w-scale", "0.7"],
        input=spoken(text).encode(), check=True, capture_output=True)
    with wave.open(str(out)) as w:
        return w.getnframes() / w.getframerate()

if __name__ == "__main__":
    voice, scale, outdir = Path(sys.argv[1]), float(sys.argv[2]), Path(sys.argv[3])
    lines = [l.strip() for l in sys.stdin if l.strip()]
    tot = 0
    for i, l in enumerate(lines):
        d = synth(l, outdir / f"{i:02d}.wav", voice, scale)
        tot += d
        print(f"{d:5.2f}  {spoken(l)}")
    print("total", round(tot, 2))
