"""Voiceover captions as .srt (for platforms that show captions on muted autoplay).

    python3 tools/srt.py <ad-id>   -> out/<ad-id>.srt
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ts(s):
    ms = int(round(s * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


for ad in sys.argv[1:]:
    lines = json.load(open(os.path.join(ROOT, "scripts.json")))[ad]["lines"]
    meta = json.load(open(os.path.join(ROOT, "build", ad, "meta.json")))
    durs = json.load(open(os.path.join(ROOT, "build", ad, "vo", "durations.json")))
    out = []
    for i, (t, text, d) in enumerate(zip(meta["vo"], lines, durs)):
        out.append(f"{i + 1}\n{ts(t)} --> {ts(min(t + d + 0.2, meta['dur']))}\n{text}\n")
    os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    open(os.path.join(ROOT, "out", ad + ".srt"), "w").write("\n".join(out))
    print("wrote out/%s.srt" % ad)
