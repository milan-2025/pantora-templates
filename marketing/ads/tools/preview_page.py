"""Builds out/preview/: one page that plays every ad with switches for the voice-over,
the sound effects and the music, plus the script of the ad as it plays.

  python3 tools/preview_page.py
"""
import glob, html, json, os, shutil, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'out', 'preview')


def ff(*args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *args], check=True)


ads = []
for page in sorted(glob.glob(os.path.join(ROOT, 'ads', 'ad*.html'))):
    base = os.path.basename(page)[:-5]; ad = base.split('-')[0]
    src = os.path.join(ROOT, 'out', ad)
    if not os.path.exists(os.path.join(src, 'video.mp4')):
        continue
    dst = os.path.join(OUT, ad); os.makedirs(dst, exist_ok=True)
    # a lighter copy of the picture for the browser, and the four layers as mp3
    ff('-i', os.path.join(src, 'video.mp4'), '-vf', 'scale=720:1280', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', os.path.join(dst, 'video.mp4'))
    for layer in ('vo', 'sfx', 'music', 'music-duck'):
        ff('-i', os.path.join(src, 'preview', f'{layer}.wav'), '-c:a', 'libmp3lame', '-b:a', '112k', os.path.join(dst, f'{layer}.mp3'))
    ff('-ss', '1.2', '-i', os.path.join(src, 'video.mp4'), '-frames:v', '1', '-vf', 'scale=360:640', '-q:v', '4', os.path.join(dst, 'poster.jpg'))
    spec = json.load(open(os.path.join(src, 'lines.json'))); tl = json.load(open(os.path.join(src, 'timeline.json')))
    title = open(page).read().split('<title>')[1].split('</title>')[0].split('·', 1)[-1].strip()
    scenes = [{'t': round(s['start'], 2), 'screen': ' · '.join(x for x in [l.get('kicker', ''), l.get('title', '')] if x), 'vo': l['vo']} for l, s in zip(spec['lines'], tl['scenes'])]
    ads.append({'id': ad, 'file': base, 'title': title, 'hook': spec['lines'][0]['vo'], 'len': round(tl['total']), 'scenes': scenes})

tpl = open(os.path.join(ROOT, 'tools', 'preview.html')).read()
open(os.path.join(OUT, 'index.html'), 'w').write(tpl.replace('/*ADS*/[]', json.dumps(ads, ensure_ascii=False)))
print(f'{len(ads)} ads -> {OUT}')
