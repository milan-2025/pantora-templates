#!/usr/bin/env bash
# Builds the finished ads: video frames (render.mjs), soundtrack (audio.py), then the MP4s.
#   VOICE=/path/to/en_GB-cori-high.onnx marketing/photos-ads/build.sh ad1-guests ad2-one-link ad3-albums
# Each ad gives out/<name>.mp4 (voice + music + effects) and out/<name>-no-voice.mp4 (music + effects).
set -euo pipefail
cd "$(dirname "$0")"
for name in "$@"; do
  node render.mjs "$name"
  python3 audio.py "$name" ${VOICE:+--voice "$VOICE"}
  for mix in full novo; do
    out="out/$name.mp4"; [ "$mix" = novo ] && out="out/$name-no-voice.mp4"
    ffmpeg -y -loglevel error -i "out/$name.video.mp4" -i "out/$name.$mix.wav" -map 0:v -map 1:a -c:v copy \
      -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart "$out"
    echo "wrote $out"
  done
done
