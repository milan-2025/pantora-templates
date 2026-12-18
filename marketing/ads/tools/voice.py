"""Voice-over and timeline for one ad.

  python3 voice.py <lines.json> <outDir> [--lang en|hi]

Reads the scene list printed by `render.cjs lines`, speaks each scene's line with
Kokoro (an open-source text-to-speech model that runs offline), then fixes every
scene's start and length so the pictures wait for the voice. Scene lengths are
rounded up to whole beats of the music, so cuts land on the beat.

Writes: timeline.json, vo-<lang>.wav (the whole voice track), subtitles-<lang>.srt
"""
import json, math, os, re, sys
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.environ.get('KOKORO_DIR', os.path.join(HERE, '..', '.models'))
SR = 24000
TARGET = 60.0


def tts():
    from kokoro_onnx import Kokoro
    return Kokoro(os.path.join(MODELS, 'kokoro.onnx'), os.path.join(MODELS, 'voices.bin'))


# How Kokoro should say Hindi wedding words (IPA). Everything else goes through its own phonemizer.
LEX = {
    'mehndi': 'mˈɛhndiː', 'sangeet': 'sʌŋɡˈiːt', 'ji': 'dʒˈiː', 'dhol': 'dˈoʊl', 'baraat': 'bəɹˈɑːt',
    'haldi': 'hˈʌldiː', 'pithi': 'pˈiːʈʰiː', 'jaggo': 'dʒˈʌɡɡoʊ', 'garba': 'ɡˈʌɾbɑː', 'shagun': 'ʃˈʌɡʊn', 'lakh': 'lˈɑːk', 'bua': 'bˈuːɑː', 'roka': 'ɹˈoʊkɑː',
    'vidaai': 'vɪdˈaɪ', 'halwai': 'hʌlwˈaɪ', 'milni': 'mˈɪlniː', 'pheras': 'fˈeɪɹɑːz', 'mayra': 'mˈaɪɹɑː',
    'didi': 'dˈiːdiː', 'bhaiya': 'bˈaɪjɑː', 'mandap': 'mˈʌndʌp', 'shaadi': 'ʃˈɑːdiː', 'chacha': 'tʃˈɑːtʃɑː',
    'mama': 'mˈɑːmɑː', 'pandit': 'pˈʌndɪt', 'len-den': 'lˈeɪn dˈeɪn', 'upi': 'jˈuː pˈiː ˈaɪ',
}
LEX_RE = re.compile(r"\b(" + "|".join(sorted(map(re.escape, LEX), key=len, reverse=True)) + r")\b", re.I)


def speak(k, text, voice, speed, lang):
    if lang != 'en-us' or not LEX_RE.search(text):
        return k.create(text, voice=voice, speed=speed, lang=lang)
    parts, last = [], 0
    for m in LEX_RE.finditer(text):
        if m.start() > last:
            parts.append(k.tokenizer.phonemize(text[last:m.start()], lang))
        parts.append(LEX[m.group(1).lower()])
        last = m.end()
    if last < len(text):
        parts.append(k.tokenizer.phonemize(text[last:], lang))
    ph = ' '.join(p.strip() for p in parts if p.strip())
    ph = re.sub(r'\s+([.,!?;:])', r'\1', ph)
    return k.create(ph, voice=voice, speed=speed, lang=lang, is_phonemes=True)


def trim(x, thr=0.01):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0:
        return x
    return x[max(0, idx[0] - 200): idx[-1] + 1200]


def srt_time(t):
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60)
    return f"{int(h):02}:{int(m):02}:{int(s):02},{int(round((s - int(s)) * 1000)):03}"


def main():
    lines_file, out = sys.argv[1], sys.argv[2]
    lang = sys.argv[sys.argv.index('--lang') + 1] if '--lang' in sys.argv else 'en'
    os.makedirs(out, exist_ok=True)
    spec = json.load(open(lines_file))
    meta, lines = spec['meta'], spec['lines']
    bpm = float(meta.get('bpm', 100)); beat = 60.0 / bpm
    voice = meta.get('voice', 'af_heart') if lang == 'en' else meta.get('voiceHi', 'hf_alpha')
    speed = float(meta.get('speed', 1.0))
    k = tts()

    clips = []
    for ln in lines:
        text = ln['say'] or ln['vo']
        if lang == 'hi':
            text = ln.get('hi') or ''
        if not text:
            clips.append(np.zeros(0, dtype=np.float32)); continue
        audio, sr = speak(k, text, voice, speed, 'en-us' if lang == 'en' else 'hi')
        assert sr == SR
        clips.append(trim(audio.astype(np.float32)))

    # timeline: the hindi track (and --keep-timeline) reuse the existing timing, so the rendered video still fits
    tl_path = os.path.join(out, 'timeline.json')
    if (lang != 'en' or '--keep-timeline' in sys.argv) and os.path.exists(tl_path):
        tl = json.load(open(tl_path))
    else:
        start, scenes = 0.0, []
        for ln, clip in zip(lines, clips):
            need = ln['lead'] + len(clip) / SR + ln['tail'] if len(clip) else 0
            dur = max(ln['min'], need)
            dur = math.ceil(dur / beat - 1e-6) * beat
            if ln['fill'] and start + dur < TARGET:
                dur = math.ceil((TARGET - start) / beat - 1e-6) * beat
            scenes.append({'id': ln['id'], 'start': round(start, 4), 'dur': round(dur, 4), 'vo_at': round(start + ln['lead'], 4), 'vo_len': round(len(clip) / SR, 3)})
            start += dur
        tl = {'total': round(start, 4), 'bpm': bpm, 'scenes': scenes}
        json.dump(tl, open(tl_path, 'w'), indent=1)

    total = tl['total']
    track = np.zeros(int((total + 1) * SR), dtype=np.float32)
    srt, n = [], 1
    for sc, ln, clip in zip(tl['scenes'], lines, clips):
        if not len(clip):
            continue
        at = sc['start'] + ln['lead']
        room = sc['dur'] - ln['lead'] + 0.6  # may run a little under the next scene's entrance
        if len(clip) / SR > room:
            print(f"  ! {sc['id']}: {lang} line is {len(clip)/SR:.2f}s, room {room:.2f}s", file=sys.stderr)
        i = int(at * SR)
        track[i:i + len(clip)] += clip[: len(track) - i]
        text = ln['vo'] if lang == 'en' else ln.get('hi', '')
        srt.append(f"{n}\n{srt_time(at)} --> {srt_time(at + len(clip) / SR)}\n{text}\n"); n += 1
    track = track[: int(total * SR)]
    peak = np.max(np.abs(track)) or 1
    sf.write(os.path.join(out, f'vo-{lang}.wav'), track / peak * 0.89, SR)
    open(os.path.join(out, f'subtitles-{lang}.srt'), 'w').write('\n'.join(srt))
    print(json.dumps({'total': total, 'scenes': [(s['id'], s['dur'], s.get('vo_len')) for s in tl['scenes']]}))


if __name__ == '__main__':
    main()
