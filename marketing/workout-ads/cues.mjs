// Sound-effect and voiceover cues for the three ads. Times are seconds from the start and follow the animation timings
// in ads.html (ads 1–3) and ads-long.html (ads 4–6): if you move something there, move its cue here too.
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

// Ticks every `step` seconds from a to b, for counters that roll.
const every = (a, b, step, type, gain) => range(Math.floor((b - a) / step) + 1, (i) => ({ t: +(a + i * step).toFixed(2), type, gain }));
// The 30-second ads end the same way: a riser into the end card, a whoosh as the last scene leaves, a thump as the logo lands.
const endAt = (s) => [
  { t: s - 1.0, type: "riser", gain: 0.6 },
  { t: s - 0.35, type: "whoosh" },
  { t: s, type: "thump" },
  { t: s + 1.0, type: "pop", gain: 0.6 },
];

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

  // ---------- 30-second ads (ads-long.html) ----------
  4: {
    vo: [
      { t: 0.3, text: "Most challenges don't fail on day one. They fade out by week two." },
      { t: 4.4, text: "Pandora Workout. A little every day. Results all year." },
      { t: 8.1, text: "Pick one of nine challenges, from nine to a hundred days." },
      { t: 12.3, text: "Press play. Just follow along." },
      // 14–17 s is left to the app's 3-2-1 beeps.
      { t: 17.8, text: "Streaks, levels, badges and daily quests make it a little addictive." },
      { t: 22.6, text: "And it keeps your whole fitness story, for years." },
      { t: 26.5, text: "Your streak starts today. Start your challenge free." },
    ],
    sfx: [
      { t: 0.15, type: "pop", gain: 0.5 },
      ...range(9, (i) => ({ t: +(0.6 + i * 0.12).toFixed(2), type: "tick", gain: 0.5 })),
      { t: 1.9, type: "pop", gain: 0.5 },
      { t: 3.4, type: "whoosh" },
      { t: 3.8, type: "pop", gain: 0.6 },
      { t: 4.2, type: "pop", gain: 0.25 },
      { t: 5.1, type: "pop", gain: 0.25 },
      { t: 7.1, type: "whoosh", gain: 0.3 },
      ...range(9, (i) => ({ t: +(7.7 + i * 0.12).toFixed(2), type: "pop", gain: 0.35 })),
      { t: 9.5, type: "ding", gain: 0.5 },
      ...range(4, (k) => ({ t: +(10.4 + k * 0.35).toFixed(2), type: "tick", gain: 0.6 })),
      { t: 12.0, type: "whoosh" },
      { t: 13.3, type: "pop" }, { t: 14.4, type: "pop", gain: 0.6 }, { t: 15.4, type: "pop", gain: 0.6 },
      { t: 14.0, type: "beep" }, { t: 15.0, type: "beep" }, { t: 16.0, type: "beep" }, { t: 17.0, type: "beepHigh" },
      { t: 17.4, type: "whoosh" },
      { t: 18.0, type: "whoosh", gain: 0.3 }, { t: 18.6, type: "whoosh", gain: 0.3 }, { t: 19.2, type: "whoosh", gain: 0.3 }, { t: 20.2, type: "whoosh", gain: 0.3 },
      ...every(18.25, 19.75, 0.1, "tick", 0.35),
      ...range(6, (i) => ({ t: +(19.5 + i * 0.15).toFixed(2), type: "pop", gain: 0.45 })),
      { t: 20.5, type: "ding", gain: 0.6 },
      { t: 21.2, type: "sparkle", gain: 0.7 },
      { t: 22.2, type: "whoosh" },
      { t: 22.8, type: "pop" },
      { t: 23.1, type: "sparkle", gain: 0.4 },
      { t: 23.6, type: "pop", gain: 0.5 }, { t: 24.0, type: "pop", gain: 0.5 }, { t: 24.4, type: "pop", gain: 0.5 },
      ...endAt(26.1),
    ],
  },
  5: {
    vo: [
      { t: 0.3, text: "New to workouts? Start with ten minutes a day." },
      { t: 4.3, text: "Pick a gentle plan, sized to your level." },
      { t: 9.4, text: "Every move has an easier version." },
      { t: 12.6, text: "Tap too hard, and your next workouts get lighter." },
      { t: 16.4, text: "As you get stronger, the plan grows with you." },
      { t: 21.4, text: "Retest as you go, and see how far you've come.", say: "Test again as you go, and see how far you've come." },
      { t: 26.3, text: "Ten minutes a day. Start your challenge free." },
    ],
    sfx: [
      { t: 0.15, type: "pop", gain: 0.5 },
      { t: 0.9, type: "pop" },
      { t: 2.6, type: "sparkle", gain: 0.5 },
      { t: 1.7, type: "pop", gain: 0.5 },
      { t: 3.8, type: "whoosh" },
      { t: 4.5, type: "whoosh", gain: 0.3 }, { t: 5.1, type: "whoosh", gain: 0.3 }, { t: 5.7, type: "whoosh", gain: 0.3 },
      { t: 8.8, type: "whoosh" },
      { t: 10.2, type: "pop", gain: 0.6 },
      { t: 11.2, type: "tick" }, { t: 11.25, type: "pop", gain: 0.5 },
      { t: 12.8, type: "pop", gain: 0.5 },
      { t: 13.7, type: "tick" },
      { t: 14.1, type: "notify" },
      { t: 15.8, type: "whoosh" },
      { t: 16.5, type: "pop" },
      ...every(16.9, 20.1, 0.11, "tick", 0.35),
      { t: 20.2, type: "ding", gain: 0.5 },
      { t: 20.8, type: "whoosh" },
      { t: 21.5, type: "pop" },
      { t: 22.0, type: "pop", gain: 0.5 }, { t: 22.5, type: "pop", gain: 0.5 }, { t: 23.0, type: "pop", gain: 0.5 },
      { t: 23.8, type: "ding", gain: 0.6 },
      ...endAt(25.8),
    ],
  },
  6: {
    vo: [
      { t: 0.3, text: "Work out together. The whole family, one plan." },
      { t: 4.3, text: "Everyone gets their own challenge, and their own streak." },
      { t: 9.6, text: "Compete on a weekly leaderboard, with cheers and nudges.", say: "Compete on a weekly leaderboard, with cheering and nudges." },
      { t: 16.0, text: "Because nobody wants to break the streak." },
      { t: 21.0, text: "Invite everyone with one link. Up to seven people on Pro." },
      { t: 26.3, text: "Work out together. Start your challenge free." },
    ],
    sfx: [
      ...range(4, (i) => ({ t: +(0.1 + i * 0.2).toFixed(2), type: "pop", gain: 0.7 })),
      { t: 0.9, type: "pop", gain: 0.4 },
      { t: 1.6, type: "pop", gain: 0.4 },
      { t: 3.8, type: "whoosh" },
      ...range(4, (i) => ({ t: +(4.5 + i * 0.4).toFixed(2), type: "whoosh", gain: 0.3 })),
      ...every(5.3, 7.4, 0.15, "tick", 0.3),
      ...range(4, (i) => ({ t: +(7.1 + i * 0.3).toFixed(2), type: "pop", gain: 0.7 })),
      { t: 9.0, type: "whoosh" },
      ...range(4, (i) => ({ t: +(10.1 + i * 0.15).toFixed(2), type: "pop", gain: 0.4 })),
      ...every(10.7, 12.7, 0.1, "tick", 0.3),
      { t: 11.0, type: "pop", gain: 0.6 }, { t: 12.2, type: "pop", gain: 0.6 },
      { t: 13.2, type: "notify" },
      { t: 15.4, type: "whoosh" },
      { t: 16.2, type: "notify" },
      { t: 17.4, type: "notify" },
      { t: 18.0, type: "ding", gain: 0.5 },
      { t: 18.6, type: "notify" },
      { t: 19.1, type: "pop", gain: 0.6 },
      { t: 20.4, type: "whoosh" },
      { t: 21.2, type: "pop" },
      ...range(7, (i) => ({ t: +(21.6 + i * 0.15).toFixed(2), type: "pop", gain: 0.45 })),
      ...endAt(25.8),
    ],
  },
};
