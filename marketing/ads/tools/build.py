"""Builds the ads end to end.

  python3 tools/build.py              # every ad in ads/
  python3 tools/build.py ad3 ad5      # only these (matched by file-name prefix)
  python3 tools/build.py --audio-only # keep the rendered pictures, redo voice, music and mixes
  python3 tools/build.py --hi         # also make the Hindi voice-over versions (for ads that have data-hi lines)
  python3 tools/build.py --mux-only   # only redo the final MP4s from what is already in out/

For each ad, out/<id>/ ends up with:
  <id>-<name>.mp4                 voice-over + music + sound effects
  <id>-<name>-no-voiceover.mp4    music + sound effects (on-screen words carry the message)
  <id>-<name>-music-only.mp4      music only
  <id>-<name>-hindi.mp4           Hindi voice-over (with --hi)
  stems/ music.wav, sfx.wav, vo-en.wav   to remix in any editor
  subtitles-en.srt, poster.jpg, timeline.json
"""
import glob, json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
NODE_ENV = dict(os.environ, NODE_PATH=subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip())


def run(cmd, **kw):
    print('  $', ' '.join(cmd[:4]), '...' if len(cmd) > 4 else '', flush=True)
    subprocess.run(cmd, check=True, **kw)


def build(html, audio_only=False, hindi=False, mux_only=False):
    base = os.path.basename(html)[:-5]                # ad1-chaos-to-calm
    ad_id = base.split('-')[0]                        # ad1
    out = os.path.join(ROOT, 'out', ad_id)
    os.makedirs(out, exist_ok=True)
    print(f'== {base}', flush=True)
    if mux_only:
        return finish(base, out)

    lines = subprocess.run(['node', os.path.join(HERE, 'render.cjs'), 'lines', html], capture_output=True, text=True, env=NODE_ENV, check=True).stdout
    open(os.path.join(out, 'lines.json'), 'w').write(lines)
    spec = json.loads(lines)
    json.dump(spec['meta'], open(os.path.join(out, 'meta.json'), 'w'))

    if not audio_only and os.path.exists(os.path.join(out, 'timeline.json')):
        os.remove(os.path.join(out, 'timeline.json'))
    run(['python3', os.path.join(HERE, 'voice.py'), os.path.join(out, 'lines.json'), out] + (['--keep-timeline'] if audio_only else []))
    if hindi and any(l.get('hi') for l in spec['lines']):
        run(['python3', os.path.join(HERE, 'voice.py'), os.path.join(out, 'lines.json'), out, '--lang', 'hi'])

    if audio_only and os.path.exists(os.path.join(out, 'video.mp4')):
        run(['node', os.path.join(HERE, 'render.cjs'), 'stills', html, out], env=NODE_ENV)  # refreshes cues.json only
    else:
        run(['node', os.path.join(HERE, 'render.cjs'), 'video', html, out, '30'], env=NODE_ENV)
    run(['python3', os.path.join(HERE, 'audio.py'), out, os.path.join(out, 'meta.json')])
    finish(base, out)


def finish(base, out):
    # the master render is near-lossless; the files you upload are a lighter encode of it
    web = os.path.join(out, 'video-web.mp4')
    if not os.path.exists(web) or os.path.getmtime(web) < os.path.getmtime(os.path.join(out, 'video.mp4')):
        run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(out, 'video.mp4'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '21',
             '-pix_fmt', 'yuv420p', '-movflags', '+faststart', web])
    variants = [('', 'mix-full-en.wav'), ('-no-voiceover', 'mix-novo.wav'), ('-music-only', 'mix-music.wav')]
    if os.path.exists(os.path.join(out, 'mix-full-hi.wav')):
        variants.append(('-hindi', 'mix-full-hi.wav'))
    for suffix, wav in variants:
        dst = os.path.join(out, f'{base}{suffix}.mp4')
        run(['ffmpeg', '-y', '-loglevel', 'error', '-i', web, '-i', os.path.join(out, wav),
             '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', dst])

    stems = os.path.join(out, 'stems'); os.makedirs(stems, exist_ok=True)
    for f in ('music.wav', 'sfx.wav', 'vo-en.wav', 'vo-hi.wav'):
        if os.path.exists(os.path.join(out, f)):
            shutil.copy(os.path.join(out, f), os.path.join(stems, f))
    # poster = a frame from the end card
    tl = json.load(open(os.path.join(out, 'timeline.json')))
    run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(tl['scenes'][-1]['start'] + 4.5), '-i', os.path.join(out, 'video.mp4'), '-frames:v', '1', '-q:v', '3', os.path.join(out, 'poster.jpg')])
    print(f'   done: {tl["total"]:.1f}s', flush=True)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    files = sorted(glob.glob(os.path.join(ROOT, 'ads', 'ad*.html')))
    if args:
        files = [f for f in files if any(os.path.basename(f).startswith(a) for a in args)]
    for f in files:
        build(f, audio_only='--audio-only' in sys.argv, hindi='--hi' in sys.argv, mux_only='--mux-only' in sys.argv)
