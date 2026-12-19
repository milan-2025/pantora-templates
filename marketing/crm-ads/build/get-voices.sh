#!/usr/bin/env bash
# Download the Piper voices the ads use into build/voices/ (about 180 MB, not committed).
# Only voices trained on public-domain or CC0 recordings, so the audio can be used in paid ads.
#   en_US-joe-medium     male,   dataset CC0           (ads 1, 3, 5)
#   en_US-ljspeech-high  female, dataset public domain (ads 2, 4)
# Do NOT swap in ryan, lessac, hfc_*, alan or other voices with "NC" / research-only licences.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p voices
base=https://huggingface.co/rhasspy/piper-voices/resolve/main
for v in en/en_US/joe/medium/en_US-joe-medium en/en_US/ljspeech/high/en_US-ljspeech-high; do
  n=$(basename "$v")
  [ -f "voices/$n.onnx" ] || curl -fL -o "voices/$n.onnx" "$base/$v.onnx"
  [ -f "voices/$n.onnx.json" ] || curl -fL -o "voices/$n.onnx.json" "$base/$v.onnx.json"
done
echo "voices ready in $(pwd)/voices"
