"""Writes SCRIPTS.md: every ad's scenes with timings, on-screen words and voice-over (for voice artists, editors and ad copy)."""
import json, os, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = ['# Ad scripts', '', 'Timings are from the rendered videos. "On screen" is the headline the viewer reads; "Voice-over" is what the voice says (also in each ad\'s `subtitles-en.srt`).', '']
for html in sorted(glob.glob(os.path.join(ROOT, 'ads', 'ad*.html'))):
    base = os.path.basename(html)[:-5]; ad = base.split('-')[0]
    d = os.path.join(ROOT, 'out', ad)
    spec = json.load(open(os.path.join(d, 'lines.json'))); tl = json.load(open(os.path.join(d, 'timeline.json')))
    title = open(html).read().split('<title>')[1].split('</title>')[0].split('·', 1)[-1].strip()
    out += [f'## {ad[2:]}. {title} (`{base}`, {tl["total"]:.0f} s)', '', '| Time | Scene | On screen | Voice-over |', '|---|---|---|---|']
    for ln, sc in zip(spec['lines'], tl['scenes']):
        t0, t1 = sc['start'], sc['start'] + sc['dur']
        screen = ' · '.join(x for x in [ln.get('kicker', ''), ln.get('title', '')] if x).replace('|', '/')
        out.append(f"| {int(t0//60)}:{t0%60:04.1f}–{int(t1//60)}:{t1%60:04.1f} | {sc['id']} | {screen} | {ln['vo']} |")
    out.append('')
open(os.path.join(ROOT, 'SCRIPTS.md'), 'w').write('\n'.join(out))
print('SCRIPTS.md written')
