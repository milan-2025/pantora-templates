// Sound-effect and voiceover cues for the three ads. Times are seconds from the start and follow the animation timings
// in ads.html: if you move something there, move its cue here too.
//
// vo:  { t, text, say? }  text is the line as written (and what a voice actor reads); say, if given, is what the
//      text-to-speech voice is fed instead, spelled so it pronounces Hindi words right. A line that runs into the next
//      one is sped up a little to fit (render.mjs warns when it can't).
// sfx: { t, type, gain? }  type is one of the sounds in SFX (render.mjs).

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ease = (p) => 1 - Math.pow(1 - p, 3);

// Ad 3: one tick each time the 90-day countdown shows a new number (same formula as seek() in ads.html), at most every 60 ms.
function countdownTicks() {
  const out = [];
  let last = 90, lastT = -1;
  for (let f = 0; f <= 2.1 * 30; f++) {
    const t = 8.1 + f / 30, d = Math.round(90 - 89 * ease(Math.min(1, f / 30 / 2.1)));
    if (d !== last && t - lastT >= 0.06) { out.push({ t, type: "tick", gain: 0.5 }); lastT = t; }
    last = d;
  }
  return out;
}

const endCard = [
  { t: 10.3, type: "riser", gain: 0.6 },
  { t: 10.9, type: "whoosh" },
  { t: 11.3, type: "thump" },
  { t: 12.3, type: "pop", gain: 0.6 },
];

export const CUES = {
  1: {
    vo: [
      { t: 0.3, text: "Get fit at home. No gym, no equipment." },
      { t: 3.3, text: "Press play. We count with you." },
      // 6–9 s is left to the app's own 3-2-1 beeps.
      { t: 9.3, text: "Every move, sized to your level." },
      { t: 11.6, text: "Start your challenge free. No card needed." },
    ],
    sfx: [
      { t: 0.15, type: "pop", gain: 0.5 },
      { t: 0.85, type: "pop", gain: 0.5 },
      { t: 2.75, type: "whoosh" },
      { t: 4.0, type: "pop" },
      { t: 6.0, type: "beep" }, { t: 7.0, type: "beep" }, { t: 8.0, type: "beep" }, { t: 9.0, type: "beepHigh" },
      { t: 6.0, type: "pop", gain: 0.6 },
      { t: 9.4, type: "pop" },
      ...[9.2, 10.0, 10.8].map((t) => ({ t, type: "tick" })),
      ...endCard,
    ],
  },
  2: {
    vo: [
      { t: 0.3, text: "Never miss a day." },
      { t: 3.3, text: "Build a streak, one day at a time." },
      { t: 6.0, text: "Your buddy cheers you on." },
      { t: 7.9, text: "Unlock gifts, badges and levels." },
      { t: 11.5, text: "Start your challenge free on Pandora Workout.", say: "Start your challenge free, with Pandora Workout." },
    ],
    sfx: [
      { t: 0.1, type: "pop" },
      { t: 2.75, type: "whoosh" },
      ...range(11, (k) => ({ t: 3.4 + ((k + 1) * 2.4) / 11, type: "tick", gain: 0.45 })),
      ...range(7, (i) => ({ t: 3.6 + i * 0.3, type: "pop", gain: 0.45 })),
      { t: 4.2, type: "pop" },
      { t: 5.4, type: "pop" },
      { t: 5.9, type: "notify" },
      { t: 7.6, type: "sparkle" },
      { t: 7.65, type: "ding", gain: 0.5 },
      { t: 7.8, type: "pop", gain: 0.7 },
      { t: 9.4, type: "pop", gain: 0.7 },
      { t: 10.1, type: "ding", gain: 0.7 },
      ...endCard,
    ],
  },
  3: {
    vo: [
      { t: 0.3, text: "Shaadi coming up? Get outfit-ready at home.", say: "Shahdee coming up? Get outfit ready at home." },
      { t: 3.6, text: "Arms and back for the outfit." },
      { t: 5.8, text: "Cardio for the sangeet. Yoga for calm on the big day.", say: "Cardio for the sungeet. Yoga for calm on the big day." },
      { t: 11.5, text: "Shaadi Fit. Start your challenge free.", say: "Shahdee Fit. Start your challenge free." },
    ],
    sfx: [
      { t: 0.1, type: "pop" },
      { t: 0.4, type: "sparkle", gain: 0.5 },
      { t: 2.8, type: "whoosh" },
      { t: 3.5, type: "whoosh", gain: 0.35 },
      { t: 4.6, type: "whoosh", gain: 0.35 },
      { t: 5.7, type: "whoosh", gain: 0.35 },
      { t: 7.3, type: "whoosh", gain: 0.35 },
      { t: 7.7, type: "pop" },
      ...countdownTicks(),
      { t: 10.2, type: "sparkle" },
      { t: 10.2, type: "ding" },
      { t: 10.9, type: "whoosh" },
      { t: 11.3, type: "thump" },
      { t: 12.3, type: "pop", gain: 0.6 },
    ],
  },
};
