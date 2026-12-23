/**
 * WhatsApp invitation message writer: a ready message for any wedding function, in English, Hindi or Hinglish and three
 * tones. Pure functions (no React), used by /wedding-invitation-message and its tests.
 */

export type MsgLang = "en" | "hi" | "hinglish";
export type MsgTone = "formal" | "warm" | "fun";
export type MsgKind = "wedding" | "savedate" | "engagement" | "mehendi" | "haldi" | "sangeet" | "reception" | "babyshower" | "housewarming" | "reminder" | "thanks";

export const MSG_LANGS: { key: MsgLang; label: string }[] = [
  { key: "en", label: "English" },
  { key: "hi", label: "हिंदी" },
  { key: "hinglish", label: "Hinglish" },
];
export const MSG_TONES: { key: MsgTone; label: string; hint: string }[] = [
  { key: "formal", label: "Traditional", hint: "From the family, for elders and relatives" },
  { key: "warm", label: "Warm", hint: "From the couple, for everyone" },
  { key: "fun", label: "Fun", hint: "For friends" },
];
export const MSG_KINDS: { key: MsgKind; label: string; couple: boolean }[] = [
  { key: "wedding", label: "Wedding", couple: true },
  { key: "savedate", label: "Save the date", couple: true },
  { key: "engagement", label: "Roka / engagement", couple: true },
  { key: "mehendi", label: "Mehendi", couple: true },
  { key: "haldi", label: "Haldi", couple: true },
  { key: "sangeet", label: "Sangeet", couple: true },
  { key: "reception", label: "Reception", couple: true },
  { key: "babyshower", label: "Baby shower", couple: true },
  { key: "housewarming", label: "Griha pravesh", couple: false },
  { key: "reminder", label: "RSVP reminder", couple: true },
  { key: "thanks", label: "Thank you", couple: true },
];

export type MsgInput = {
  kind: MsgKind; lang: MsgLang; tone: MsgTone;
  /** First name on the card, and the second (empty for a griha pravesh hosted by one family). */
  a: string; b: string;
  /** The guest's name; empty leaves {name} out of the greeting. */
  guest: string;
  hosts: string; date: string; time: string; venue: string; link: string;
};

export const DEFAULT_MSG: MsgInput = { kind: "wedding", lang: "en", tone: "warm", a: "Riya", b: "Kabir", guest: "", hosts: "", date: "", time: "", venue: "", link: "" };

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

/** "2027-02-14" → "Sunday, 14 February 2027" / "रविवार, 14 फ़रवरी 2027". Anything else is used as typed. */
export function msgDate(s: string, lang: MsgLang): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s.trim());
  if (!m) return s.trim();
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (Number.isNaN(d.getTime()) || d.getUTCDate() !== +m[3]) return "";
  const hi = lang === "hi";
  return `${(hi ? DAYS_HI : DAYS_EN)[d.getUTCDay()]}, ${d.getUTCDate()} ${(hi ? MONTHS_HI : MONTHS_EN)[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** "19:30" → "7:30 pm" / "शाम 7:30 बजे". */
export function msgTime(s: string, lang: MsgLang): string {
  const m = /^(\d\d?):(\d\d)$/.exec(s.trim());
  if (!m) return s.trim();
  const h = +m[1], h12 = h % 12 || 12, t = m[2] === "00" ? String(h12) : `${h12}:${m[2]}`;
  if (lang !== "hi") return `${t} ${h < 12 ? "am" : "pm"}`;
  return `${h < 4 ? "रात" : h < 12 ? "सुबह" : h < 16 ? "दोपहर" : h < 20 ? "शाम" : "रात"} ${t} बजे`;
}

type Words = Record<MsgLang, Record<MsgTone, string>>;
/** {c} is the couple (or family), {h} the hosts. */
const BODY: Record<MsgKind, Words> = {
  wedding: {
    en: { formal: "With the blessings of the Almighty and our elders, {h} request the pleasure of your company, with family, at the wedding of *{c}*.", warm: "We're getting married! 💍 It would mean so much to have you with us as *{c}* begin their life together.", fun: "It's official: *{c}* are tying the knot! 🎉 Clear your calendar, polish your dance moves and come hungry." },
    hi: { formal: "ईश्वर की असीम कृपा और बड़ों के आशीर्वाद से, {h} आपको *{c}* के शुभ विवाह में सपरिवार सादर आमंत्रित करते हैं।", warm: "हम शादी के बंधन में बंधने जा रहे हैं! 💍 *{c}* के नए सफ़र की शुरुआत में आपका साथ हमारे लिए बहुत ख़ास होगा।", fun: "लो जी, तारीख़ पक्की हो गई! 🎉 *{c}* की शादी है। नाचने, खाने और धूम मचाने के लिए तैयार हो जाइए।" },
    hinglish: { formal: "Bhagwan ki kripa aur badon ke aashirwad se, {h} aapko *{c}* ke shubh vivah mein saparivaar saadar aamantrit karte hain.", warm: "Hum shaadi kar rahe hain! 💍 *{c}* ke naye safar ki shuruaat mein aapka saath hona humare liye bahut khaas hoga.", fun: "Lo ji, date pakki ho gayi! 🎉 *{c}* ki shaadi hai. Naachne, khaane aur dhoom machane ke liye ready ho jaiye." },
  },
  savedate: {
    en: { formal: "We are happy to share that *{c}* are to be married. Kindly keep the date free; the invitation will follow.", warm: "Save the date! 💛 *{c}* are getting married, and we'd love you to be there. The full invitation is on its way.", fun: "Block your calendar! 📌 *{c}* are getting married. No excuses, no other plans. Invite coming soon." },
    hi: { formal: "आपको यह बताते हुए हर्ष हो रहा है कि *{c}* का विवाह तय हुआ है। कृपया यह तारीख़ हमारे लिए रखें, निमंत्रण शीघ्र भेजेंगे।", warm: "तारीख़ याद रखिए! 💛 *{c}* की शादी है और हम चाहते हैं कि आप ज़रूर आएँ। पूरा निमंत्रण जल्द आ रहा है।", fun: "कैलेंडर में निशान लगा लीजिए! 📌 *{c}* की शादी है। कोई बहाना नहीं चलेगा। निमंत्रण जल्द आ रहा है।" },
    hinglish: { formal: "Aapko yeh batate hue khushi ho rahi hai ki *{c}* ka vivah tay hua hai. Kripya yeh date humare liye rakhein, nimantran jald bhejenge.", warm: "Save the date! 💛 *{c}* ki shaadi hai aur hum chahte hain ki aap zaroor aayein. Poora invite jald aa raha hai.", fun: "Calendar block kar lo! 📌 *{c}* ki shaadi hai. Koi bahana nahi chalega. Invite jald aa raha hai." },
  },
  engagement: {
    en: { formal: "{h} request the pleasure of your company at the engagement ceremony of *{c}*.", warm: "The rings are ready! 💍 Please join us as *{c}* get engaged. Your blessings would make the day complete.", fun: "Step one of happily ever after! 💍 *{c}* are getting engaged and you're on the guest list." },
    hi: { formal: "{h} आपको *{c}* की सगाई के शुभ अवसर पर सादर आमंत्रित करते हैं।", warm: "अंगूठियाँ तैयार हैं! 💍 *{c}* की सगाई में ज़रूर आइए। आपके आशीर्वाद के बिना यह दिन अधूरा रहेगा।", fun: "पहला क़दम! 💍 *{c}* की सगाई है और आपका आना तो बनता है।" },
    hinglish: { formal: "{h} aapko *{c}* ki sagai ke shubh avsar par saadar aamantrit karte hain.", warm: "Rings ready hain! 💍 *{c}* ki sagai mein zaroor aaiye. Aapke aashirwad ke bina yeh din adhoora rahega.", fun: "Step one done! 💍 *{c}* ki sagai hai aur aapka aana toh banta hai." },
  },
  mehendi: {
    en: { formal: "{h} invite you to the Mehendi ceremony of *{c}*.", warm: "Henna, songs and chai! 🌿 Join us for the Mehendi of *{c}*.", fun: "Hands out, playlist on! 🌿 It's Mehendi time for *{c}*. Come early for the best designs." },
    hi: { formal: "{h} आपको *{c}* की मेहंदी की रस्म में सादर आमंत्रित करते हैं।", warm: "मेहंदी, गीत और चाय! 🌿 *{c}* की मेहंदी में ज़रूर आइए।", fun: "हाथ आगे, गाने चालू! 🌿 *{c}* की मेहंदी है। अच्छी डिज़ाइन चाहिए तो जल्दी आइए।" },
    hinglish: { formal: "{h} aapko *{c}* ki mehendi ki rasm mein saadar aamantrit karte hain.", warm: "Mehendi, gaane aur chai! 🌿 *{c}* ki mehendi mein zaroor aaiye.", fun: "Haath aage, gaane chaalu! 🌿 *{c}* ki mehendi hai. Achhi design chahiye toh jaldi aana." },
  },
  haldi: {
    en: { formal: "{h} invite you to the Haldi ceremony of *{c}*.", warm: "A morning of colour and laughter! 💛 Join us for the Haldi of *{c}*.", fun: "Wear something yellow you don't love too much! 💛 It's the Haldi of *{c}*." },
    hi: { formal: "{h} आपको *{c}* की हल्दी की रस्म में सादर आमंत्रित करते हैं।", warm: "रंग और हँसी से भरी सुबह! 💛 *{c}* की हल्दी में ज़रूर आइए।", fun: "पीले कपड़े पहनिए, और ऐसे जो ख़राब हो जाएँ तो ग़म न हो! 💛 *{c}* की हल्दी है।" },
    hinglish: { formal: "{h} aapko *{c}* ki haldi ki rasm mein saadar aamantrit karte hain.", warm: "Rang aur hansi se bhari subah! 💛 *{c}* ki haldi mein zaroor aaiye.", fun: "Peele kapde pehno, aur aise jo kharab ho jayein toh gham na ho! 💛 *{c}* ki haldi hai." },
  },
  sangeet: {
    en: { formal: "{h} invite you to an evening of music and dance at the Sangeet of *{c}*.", warm: "Music, dance and family! 🎶 Join us for the Sangeet of *{c}*.", fun: "The dance floor is calling! 💃🕺 It's the Sangeet of *{c}*. Sitting down is not allowed." },
    hi: { formal: "{h} आपको *{c}* के संगीत की शाम में सादर आमंत्रित करते हैं।", warm: "संगीत, नृत्य और अपने लोग! 🎶 *{c}* के संगीत में ज़रूर आइए।", fun: "डांस फ़्लोर बुला रहा है! 💃🕺 *{c}* का संगीत है। बैठना मना है।" },
    hinglish: { formal: "{h} aapko *{c}* ke sangeet ki shaam mein saadar aamantrit karte hain.", warm: "Sangeet, dance aur apne log! 🎶 *{c}* ke sangeet mein zaroor aaiye.", fun: "Dance floor bula raha hai! 💃🕺 *{c}* ka sangeet hai. Baithna mana hai." },
  },
  reception: {
    en: { formal: "{h} request the pleasure of your company at the wedding reception of *{c}*.", warm: "Come celebrate with the newlyweds! 🥂 Join us at the reception of *{c}*.", fun: "They did it! 🥂 Now let's celebrate *{c}* with good food and better company." },
    hi: { formal: "{h} आपको *{c}* के विवाह के प्रीतिभोज में सपरिवार सादर आमंत्रित करते हैं।", warm: "नवविवाहित जोड़े के साथ जश्न मनाइए! 🥂 *{c}* के रिसेप्शन में ज़रूर आइए।", fun: "शादी हो गई! 🥂 अब *{c}* के साथ दावत और जश्न की बारी है।" },
    hinglish: { formal: "{h} aapko *{c}* ke reception mein saparivaar saadar aamantrit karte hain.", warm: "Naye jode ke saath jashn manaiye! 🥂 *{c}* ke reception mein zaroor aaiye.", fun: "Shaadi ho gayi! 🥂 Ab *{c}* ke saath daawat aur jashn ki baari hai." },
  },
  babyshower: {
    en: { formal: "{h} invite you to the Godh Bharai of *{c}*, to bless the parents-to-be.", warm: "A little one is on the way! 🍼 Join us for the baby shower of *{c}*.", fun: "Tiny shoes, big party! 🍼 It's the baby shower of *{c}*. Bring your best name ideas." },
    hi: { formal: "{h} आपको *{c}* की गोद भराई की रस्म में सादर आमंत्रित करते हैं।", warm: "नन्हा मेहमान आने वाला है! 🍼 *{c}* की गोद भराई में आशीर्वाद देने ज़रूर आइए।", fun: "छोटे जूते, बड़ा जश्न! 🍼 *{c}* की गोद भराई है। नाम के सुझाव साथ लाइए।" },
    hinglish: { formal: "{h} aapko *{c}* ki godh bharai ki rasm mein saadar aamantrit karte hain.", warm: "Nanha mehmaan aane wala hai! 🍼 *{c}* ki godh bharai mein aashirwad dene zaroor aaiye.", fun: "Chhote joote, bada jashn! 🍼 *{c}* ki godh bharai hai. Naam ke ideas saath laana." },
  },
  housewarming: {
    en: { formal: "{h} request the pleasure of your company at the Griha Pravesh of our new home.", warm: "We have a new home, and it won't feel complete until you've visited! 🏡 Join us for the Griha Pravesh of *{c}*.", fun: "New keys, new address, same crazy us! 🏡 Come warm the new home of *{c}*." },
    hi: { formal: "{h} आपको अपने नए घर के गृह प्रवेश के शुभ अवसर पर सादर आमंत्रित करते हैं।", warm: "हमारा नया घर आपके आए बिना अधूरा है! 🏡 *{c}* के गृह प्रवेश में ज़रूर आइए।", fun: "नई चाबी, नया पता, हम वही पुराने! 🏡 *{c}* के नए घर में रौनक लगाने आइए।" },
    hinglish: { formal: "{h} aapko apne naye ghar ke griha pravesh ke shubh avsar par saadar aamantrit karte hain.", warm: "Humara naya ghar aapke aaye bina adhoora hai! 🏡 *{c}* ke griha pravesh mein zaroor aaiye.", fun: "Nayi chaabi, naya pata, hum wahi purane! 🏡 *{c}* ke naye ghar mein raunak lagane aaiye." },
  },
  reminder: {
    en: { formal: "This is a gentle reminder about the wedding of *{c}*. Kindly let us know if you will be joining us, and how many of you.", warm: "Just a little reminder about the wedding of *{c}* 💛 Could you tell us if you can make it, and how many of you are coming?", fun: "The caterer is asking, so we're asking! 😄 Are you coming to the wedding of *{c}*, and how many plates should we count?" },
    hi: { formal: "*{c}* के विवाह के संबंध में एक विनम्र स्मरण। कृपया बताएँ कि आप आ रहे हैं या नहीं, और कितने लोग आएँगे।", warm: "*{c}* की शादी के बारे में एक छोटी सी याद 💛 क्या आप आ पाएँगे? और कितने लोग आएँगे, यह भी बता दीजिए।", fun: "केटरर पूछ रहा है, तो हम भी पूछ रहे हैं! 😄 *{c}* की शादी में आ रहे हैं न? कितनी प्लेट गिनें?" },
    hinglish: { formal: "*{c}* ke vivah ke baare mein ek vinamra reminder. Kripya batayein ki aap aa rahe hain ya nahi, aur kitne log aayenge.", warm: "*{c}* ki shaadi ke baare mein ek chhoti si yaad 💛 Kya aap aa payenge? Aur kitne log aayenge, yeh bhi bata dijiye.", fun: "Caterer pooch raha hai, toh hum bhi pooch rahe hain! 😄 *{c}* ki shaadi mein aa rahe ho na? Kitni plate ginein?" },
  },
  thanks: {
    en: { formal: "{h} thank you sincerely for gracing the wedding of *{c}*. Your blessings mean a great deal to us.", warm: "Thank you for being there for *{c}* 💛 Your love and blessings made the day what it was.", fun: "You came, you danced, you finished the gulab jamun! 😄 Thank you for celebrating with *{c}*." },
    hi: { formal: "*{c}* के विवाह में पधारने के लिए {h} आपका हार्दिक धन्यवाद करते हैं। आपका आशीर्वाद हमारे लिए अनमोल है।", warm: "*{c}* की ख़ुशी में शामिल होने के लिए दिल से शुक्रिया 💛 आपके प्यार और आशीर्वाद ने इस दिन को ख़ास बना दिया।", fun: "आप आए, नाचे और गुलाब जामुन ख़त्म कर दिए! 😄 *{c}* के साथ जश्न मनाने के लिए शुक्रिया।" },
    hinglish: { formal: "*{c}* ke vivah mein padharne ke liye {h} aapka haardik dhanyavaad karte hain. Aapka aashirwad humare liye anmol hai.", warm: "*{c}* ki khushi mein shaamil hone ke liye dil se shukriya 💛 Aapke pyaar aur aashirwad ne is din ko khaas bana diya.", fun: "Aap aaye, naache aur gulab jamun khatam kar diye! 😄 *{c}* ke saath jashn manane ke liye shukriya." },
  },
};

const T: Record<MsgLang, { hi: [string, string]; and: string; fam: string; date: string; time: string; venue: string; link: string; reply: string; bye: Record<MsgTone, string> }> = {
  en: { hi: ["Namaste {g} 🙏", "Namaste 🙏"], and: " & ", fam: "our families", date: "📅 {v}", time: "🕖 {v}", venue: "📍 {v}", link: "💌 Details and RSVP: {v}", reply: "Please reply to let us know if you can come.", bye: { formal: "With warm regards,\n{h}", warm: "With love,\n{c}", fun: "See you there! 🥳\n{c}" } },
  hi: { hi: ["नमस्ते {g} 🙏", "नमस्ते 🙏"], and: " और ", fam: "हमारे परिवार", date: "📅 {v}", time: "🕖 {v}", venue: "📍 {v}", link: "💌 पूरी जानकारी और RSVP: {v}", reply: "कृपया बताएँ कि आप आ पाएँगे या नहीं।", bye: { formal: "सादर,\n{h}", warm: "प्यार सहित,\n{c}", fun: "मिलते हैं! 🥳\n{c}" } },
  hinglish: { hi: ["Namaste {g} 🙏", "Namaste 🙏"], and: " aur ", fam: "humare parivaar", date: "📅 {v}", time: "🕖 {v}", venue: "📍 {v}", link: "💌 Poori details aur RSVP: {v}", reply: "Please bataiye ki aap aa payenge ya nahi.", bye: { formal: "Saadar,\n{h}", warm: "Pyaar sahit,\n{c}", fun: "Milte hain! 🥳\n{c}" } },
};

const clean = (s: string, max = 120) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export function writeMessage(v: MsgInput): string {
  const w = T[v.lang];
  const couple = [clean(v.a, 60), clean(v.b, 60)].filter(Boolean).join(w.and) || "…";
  const hosts = clean(v.hosts) || w.fam;
  const fill = (s: string) => s.replace(/\{c\}/g, couple).replace(/\{h\}/g, hosts);
  const guest = clean(v.guest, 60);
  const invites = v.kind !== "thanks" && v.kind !== "reminder";
  const facts = v.kind === "thanks" ? [] : [
    [w.date, msgDate(clean(v.date), v.lang)], [w.time, msgTime(clean(v.time), v.lang)], [w.venue, clean(v.venue)], [w.link, clean(v.link, 300)],
  ].filter((x) => x[1]).map(([t, x]) => t.replace("{v}", () => x));
  // A sentence that starts with the family ("our families request…") starts with a capital letter.
  const body = fill(BODY[v.kind][v.lang][v.tone]).replace(/^[a-z]/, (c) => c.toUpperCase());
  const parts = [guest ? w.hi[0].replace("{g}", () => guest) : w.hi[1], body, facts.join("\n"), invites && v.kind !== "savedate" && !clean(v.link, 300) ? w.reply : "", fill(w.bye[v.tone]).replace(/\n[a-z]/, (c) => c.toUpperCase())];
  return parts.filter(Boolean).join("\n\n");
}
