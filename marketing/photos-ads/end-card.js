/* Shared end card: call endCard({ t, head, fine, photos }) after the scenes are built. */
window.endCard = function ({ t, head, fine, photos }) {
  const el = document.createElement('div');
  el.className = 'scene end';
  el.id = 'end';
  el.innerHTML = `
    <div class="brand"><b><i></i>Pandora Wedding Photo Sharing</b></div>
    ${photos.map((p, i) => `<div class="polaroid fan" style="width:330px;height:420px;left:${375 + (i - 1) * 250}px;top:${500 + Math.abs(i - 1) * 40}px;z-index:${i === 1 ? 2 : 1}"><i style="background-image:${img(p)}"></i></div>`).join('')}
    <div class="head">${head}</div>
    <div class="cta">Create my gallery, free</div>
    <div class="url">pandoratemplates.com/<b>photos</b></div>
    <div class="fine">${fine}</div>`;
  $('.stage').appendChild(el);
  scene('#end', t, 99);
  $$('#end .fan').forEach((e, i) => {
    const r = (i - 1) * 9;
    tl(e, [[t, { opacity: 0, transform: `translateY(120px) rotate(${r * 2}deg) scale(.8)` }], [t + 0.7 + i * 0.08, { opacity: 1, transform: `rotate(${r}deg)` }]]);
  });
  sfx(t - 0.25, 'whoosh', 0.8); sfx(t + 0.55, 'thud', 0.6); sfx(t + 0.6, 'sparkle', 0.45); sfx(t + 0.95, 'pop', 0.6, 0.9);
  inn('#end .brand', t + 0.1);
  inn('#end .head', t + 0.35);
  tl('#end .cta', [[t + 0.7, { opacity: 0, transform: 'translateX(-50%) scale(.7)' }], [t + 1.1, { opacity: 1, transform: 'translateX(-50%) scale(1.06)' }], [t + 1.3, { transform: 'translateX(-50%) scale(1)' }],
    [t + 2.2, { transform: 'translateX(-50%) scale(1)' }], [t + 2.45, { transform: 'translateX(-50%) scale(1.05)' }], [t + 2.7, { opacity: 1, transform: 'translateX(-50%) scale(1)' }]]);
  inn('#end .url', t + 0.9);
  inn('#end .fine', t + 1.05);
};
