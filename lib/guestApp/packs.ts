/**
 * Ready-made games for the guest app, by wedding tradition. The couple fills their bingo squares, quiz and polls from
 * a pack on the planner's Guest App page, then edits them. Bingo boards and swaps also draw on these squares when the
 * couple's own list is too short for the board.
 */
export type GamePack = {
  id: string;
  name: string;
  bingo: string[];
  /** Quiz questions to answer about the couple: the couple writes the options and picks the right one. */
  quiz: string[];
  /** Live poll ideas: question, then options. */
  polls: { q: string; o: string[] }[];
};

export const GAME_PACKS: GamePack[] = [
  {
    id: "general",
    name: "Any wedding",
    bingo: [
      "Take a selfie with someone from the other side",
      "Learn the name of a cousin you just met",
      "Spot a guest in matching colours with the couple",
      "Get the DJ to play your request",
      "Find the oldest guest and take their blessings",
      "Click a candid of the couple laughing",
      "Dance for one full song without stopping",
      "Try a dish you've never eaten before",
      "Find someone who came from another country",
      "Get a kid to teach you a dance step",
      "Spot someone crying happy tears",
      "Compliment three outfits",
      "Make a toast to the couple",
      "Find a guest born in the same month as you",
      "Take a group photo with 10+ people",
      "Help an aunty with her dupatta",
    ],
    quiz: ["Where did the couple first meet?", "Who said “I love you” first?", "Who is the better cook?", "What was their first trip together?", "Who takes longer to get ready?", "What is their favourite food together?"],
    polls: [
      { q: "Who will cry first at the vidaai?", o: ["Bride", "Groom", "Bride's mother", "Groom's father"] },
      { q: "Best dancer of the night?", o: ["Bride's side", "Groom's side", "The kids", "The uncles"] },
      { q: "Who will be late to the next function?", o: ["Bride", "Groom", "The baraat", "Everyone"] },
      { q: "Best dish at the buffet?", o: ["Paneer", "Biryani", "Chaat", "Desserts"] },
    ],
  },
  {
    id: "punjabi",
    name: "Punjabi",
    bingo: [
      "Do bhangra to a Diljit song",
      "Spot a phulkari dupatta",
      "Get a mehndi design on your hand",
      "Hear “Balle balle!” shouted three times",
      "Catch the moment the jaggo pot is lifted",
      "Find the uncle with the loudest laugh",
      "Eat makki di roti with sarson da saag",
      "Spot a turban tied in the couple's colours",
      "Join the dhol circle",
      "See someone sprinkle notes during the dance",
      "Find the best-dressed Punjabi munda",
      "Get your name in a boli",
    ],
    quiz: ["Which Punjabi song is their favourite?", "Who will dance more at the sangeet?", "Which city is the groom's family from?"],
    polls: [{ q: "Who rules the dhol tonight?", o: ["Bride's side", "Groom's side"] }, { q: "Will the baraat be on time?", o: ["Yes!", "15 min late", "An hour late", "What time?"] }],
  },
  {
    id: "marwari",
    name: "Marwari / Rajasthani",
    bingo: [
      "Spot a bandhani or leheriya outfit",
      "Try dal baati churma",
      "Find a safa (turban) in the couple's colours",
      "Join a ghoomar circle",
      "Spot the groom's horse or elephant",
      "Click a photo by the mehndi corner",
      "Find someone wearing a bajuband",
      "Hear a folk song from the elders",
      "Get ghevar from the sweets counter",
      "Find someone from Jaipur",
      "Take a selfie with the band baaja",
      "Spot a mirror-work lehenga",
    ],
    quiz: ["Which city in Rajasthan is the family from?", "What is the couple's favourite Rajasthani dish?", "Who will win the ghoomar?"],
    polls: [{ q: "Best safa of the day?", o: ["Groom", "Groom's father", "Best man", "An uncle"] }],
  },
  {
    id: "south",
    name: "South Indian",
    bingo: [
      "Watch the thaali (mangalsutra) being tied",
      "Eat a full banana-leaf meal with your hands",
      "Spot a Kanjeevaram silk saree",
      "Hear the nadaswaram play",
      "Find jasmine flowers in someone's hair",
      "Catch the couple's oonjal (swing) moment",
      "Take a photo with the kolam",
      "Try payasam from the counter",
      "Spot a veshti with a gold border",
      "Find someone who speaks three languages",
      "See the couple playing a wedding game",
      "Count the varieties on the leaf",
    ],
    quiz: ["Which temple did the couple choose for a blessing?", "Filter coffee or tea: what do they drink?", "Who is the bigger foodie?"],
    polls: [{ q: "Who wins the ring-in-the-pot game?", o: ["Bride", "Groom"] }],
  },
  {
    id: "bengali",
    name: "Bengali",
    bingo: [
      "Hear the shankh (conch) blown",
      "Hear the ulu-dhvani",
      "Spot a red-and-white saree",
      "Eat a rosogolla or mishti doi",
      "See the shubho drishti (betel-leaf reveal)",
      "Find the topor (groom's headgear)",
      "Spot alta on someone's feet",
      "Try fish fry at the buffet",
      "Click the couple's mala bodol (garland swap)",
      "Find someone who can sing Rabindra Sangeet",
      "Take a selfie with the bride's chandan design",
      "Spot a dhuti-panjabi",
    ],
    quiz: ["Which Kolkata place is special to the couple?", "Rosogolla or sandesh: what is their pick?", "Who is more likely to sing at the sangeet?"],
    polls: [{ q: "How many fish dishes will there be?", o: ["1", "2", "3", "More!"] }],
  },
  {
    id: "gujarati",
    name: "Gujarati",
    bingo: [
      "Play garba for three songs in a row",
      "Join the dandiya with sticks",
      "Spot a chaniya choli with mirror work",
      "Eat dhokla or khandvi",
      "Catch the groom's nose being pulled at the entrance",
      "Find someone wearing a kediyu",
      "Hear the mameru gifts being shown",
      "Try the sweet farsan counter",
      "Find someone from Ahmedabad or Surat",
      "Take a selfie in the garba circle",
      "Spot the couple's family doing the same step",
      "Learn a new garba step",
    ],
    quiz: ["Who is the better garba dancer?", "What is the couple's favourite farsan?", "Who will spend longer on the dance floor?"],
    polls: [{ q: "Who will last longest in the garba?", o: ["Bride's side", "Groom's side", "The aunties", "The kids"] }],
  },
];

/** Every pack's bingo squares, in order: fills boards and swaps when the couple's list runs short. */
export const PACK_SQUARES = [...new Set(GAME_PACKS.flatMap((p) => p.bingo))];
