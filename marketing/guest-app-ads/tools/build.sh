#!/usr/bin/env bash
# Build one or more ads end to end:  tools/build.sh ad1-one-link [ad2-wedding-bingo ...]
# Needs: node + playwright (Chromium), ffmpeg, python3 with numpy scipy soundfile.
# Voiceover clips come from tools/make_vo.py (run it first, or after editing scripts.json).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p out
for AD in "$@"; do
  node tools/render.cjs "$AD" --meta
  python3 tools/audio.py "$AD"
  node tools/render.cjs "$AD"
  B="build/$AD"
  LN="loudnorm=I=-14:TP=-1.5:LRA=11"
  # 1) voiceover + music + sound effects
  ffmpeg -y -loglevel error -i "$B/video.mp4" -i "$B/mix_full.wav" -map 0:v -map 1:a -c:v copy -af "$LN" -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart "out/$AD.mp4"
  # 2) music + sound effects, no voiceover
  ffmpeg -y -loglevel error -i "$B/video.mp4" -i "$B/mix_novo.wav" -map 0:v -map 1:a -c:v copy -af "$LN" -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart "out/$AD-no-voiceover.mp4"
  # 3) silent
  ffmpeg -y -loglevel error -i "$B/video.mp4" -c:v copy -an -movflags +faststart "out/$AD-silent.mp4"
  python3 tools/srt.py "$AD"
  echo "built out/$AD.mp4 (+ -no-voiceover, -silent, .srt)"
done
