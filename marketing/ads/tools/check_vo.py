"""Transcribes a voice-over track with Whisper to catch mispronounced words.  python3 check_vo.py <vo.wav> [lang]"""
import sys, numpy as np, soundfile as sf
from scipy import signal
from faster_whisper import WhisperModel
x, sr = sf.read(sys.argv[1]); x = x.mean(1) if x.ndim > 1 else x; x = signal.resample_poly(x, 16000, sr).astype(np.float32)
m = WhisperModel('small', device='cpu', compute_type='int8')
segs, _ = m.transcribe(x, language=sys.argv[2] if len(sys.argv) > 2 else 'en', vad_filter=True)
for s in segs: print(f'{s.start:6.2f}  {s.text.strip()}')
