// A demo account eleven days into a 30-day Beginner Home Workout, for the "a few days later" part of the video:
// streak, checkpoints, tests, weight and meals, all made up and labelled as an example in the video.
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shift = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
let n = 0;
const uid = () => "demo" + (++n).toString(36);

export function day12State(today) {
  const start = shift(today, -11);
  const days = [];
  for (let i = 0; i < 11; i++) {
    const d = shift(start, i), rest = i === 3 || i === 10 - 3;
    days.push({
      id: d, ...(rest ? { rest: 1 } : { w: 1, wt: "07:" + pad(10 + i * 3), mins: 16 + (i % 4) }),
      water: 8 - (i % 5 === 2 ? 2 : 0), sleep: [7, 7.5, 6.5, 8, 7, 7.5, 7, 8, 7, 7.5, 7][i], steps: 7200 + ((i * 1370) % 3400),
      mob: 10, mood: [3, 4, 4, 3, 4, 5, 4, 4, 5, 4, 5][i], ...(i % 3 === 0 ? { weight: +(68.4 - i * 0.12).toFixed(1) } : {}),
      rpe: i === 2 ? "hard" : "ok",
    });
  }
  // Today so far: morning check-in done and two glasses of water.
  days.push({ id: today, sleep: 7.5, mood: 4, water: 2 });
  const prs = [
    { id: uid(), d: start, test: "pushups", v: 4 }, { id: uid(), d: start, test: "squats1", v: 18 }, { id: uid(), d: start, test: "plank", v: 25 },
    { id: uid(), d: shift(start, 10), test: "pushups", v: 7 }, { id: uid(), d: shift(start, 10), test: "squats1", v: 26 }, { id: uid(), d: shift(start, 10), test: "plank", v: 40 },
  ];
  const body = [0, 3, 6, 9].map((i) => ({ id: uid(), d: shift(start, i), weight: +(68.4 - i * 0.12).toFixed(1), waist: 84 - i * 0.2 }));
  const meals = [
    { id: uid(), d: today, slot: "b", n: "Poha", qty: "1 plate", kcal: 250, p: 5 },
    { id: uid(), d: today, slot: "b", n: "Masala chai", qty: "1 cup", kcal: 90, p: 3 },
  ];
  return {
    days, prs, body, meals, challenges: [],
    goals: [{ id: uid(), kind: "workouts", target: 30, start, by: null, title: "30 workouts" }],
    profile: { name: "Priya", phone: "", targets: { water: 8, sleep: 7, steps: 8000, mob: 10, need: 4 }, reminderHour: 7 },
    challenge: { id: uid(), program: "home", length: 30, start, adj: 1, groupCode: null },
    game: { seen: [], level: 6, chests: {} }, // level 6 is what these days earn, so no level-up pop-up on opening
    prefs: { sound: true, voice: true, theme: "ember" },
  };
}
