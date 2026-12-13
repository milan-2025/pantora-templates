/* ---------- starter plans by tradition: functions, rituals and tasks for Punjabi, Marwari, Gujarati, Bengali and South Indian weddings ---------- */
// "North Indian" is the planner's own sample (seed.json). The others replace its functions and ritual checklist, drop
// the sample tasks about functions they don't have, and add their own tasks. Everything stays editable.
// Who: the Family & team names a fresh plan starts with.
const TW = { B: 'Bride (Bride)', G: 'Groom (Groom)', BF: 'Bride\'s Father', BM: 'Bride\'s Mother', GF: 'Groom\'s Father', GM: 'Groom\'s Mother', MJ: 'Mama ji', BJ: 'Bua ji', CR: 'Cousin Riya', WP: 'Wedding Planner' };
// fns: [name, start time, meal, ₹ per plate, dress code]; rituals: [function, item, quantity / notes, who];
// tasks: [task, category, who, priority, days before the wedding]; drop: sample tasks naming these are left out.
const TRADITIONS = {
  north: { label: 'North Indian', icon: '🪔', blurb: 'Roka, Haldi, Mehndi, Sangeet, Baraat & Milni, Pheras, Reception' },
  punjabi: {
    label: 'Punjabi', icon: '🥁', blurb: 'Roka, Chunni, Jaggo, Maiyan, Chooda, Milni, Anand Karaj or Pheras, Doli', milni: true, drop: ['cocktail'],
    fns: [['Roka', '11:00', 'Lunch', 900, 'Traditional'], ['Chunni Chadana', '18:00', 'Dinner', 1500, 'Red and gold'], ['Sangeet', '19:00', 'Dinner', 1600, 'Glam'], ['Mehndi', '16:00', 'High tea', 450, 'Green and floral'],
      ['Jaggo', '21:00', 'Snacks only', 400, 'Phulkari and Patiala'], ['Maiyan & Vatna', '10:00', 'Lunch', 700, 'Yellow, old clothes'], ['Chooda & Kalire', '08:00', 'Breakfast', 400, 'Traditional'],
      ['Baraat & Milni', '17:00', 'Snacks only', 500, 'Sherwani, pagg'], ['Wedding Ceremony', '11:00', 'Lunch', 1500, 'Traditional'], ['Doli', '17:00', 'No meal', 0, 'Traditional'], ['Reception', '20:00', 'Dinner', 1800, 'Formal']],
    rituals: [
      ['Roka', 'Shagun thali: dry fruits, mishri, chhuare, coconut, sweets', '1 per family', 'BM'], ['Roka', 'Kara and clothes for the groom', '', 'BF'], ['Roka', 'Roli, chawal and mauli', '', 'BM'],
      ['Chunni Chadana', 'Red phulkari chunni for the bride', '1', 'GM'], ['Chunni Chadana', 'Jewellery set and ring', '', 'GM'], ['Chunni Chadana', 'Sweets and fruit baskets', 'One per close family', 'GF'],
      ['Mehndi', 'Mehndi cones and artist', 'Bride + 20 guests', 'BM'], ['Mehndi', 'Shagun mehndi from the groom’s side', '', 'GM'],
      ['Jaggo', 'Decorated gaagar (brass pot) with diyas', '1', 'MJ'], ['Jaggo', 'Mustard oil and wicks for the diyas', '1 litre', 'MJ'], ['Jaggo', 'Dhol player and boliyan list', '', 'CR'], ['Jaggo', 'Sticks with bells (khunde)', '4–6', 'CR'],
      ['Maiyan & Vatna', 'Vatna: haldi, besan, mustard oil, rose water', 'Enough for both homes', 'BM'], ['Maiyan & Vatna', 'Phulkari for the canopy, held by four women', '1', 'BJ'], ['Maiyan & Vatna', 'Ghara gharoli: water pot from the gurdwara or temple', '1', 'BJ'],
      ['Chooda & Kalire', 'Chooda (red and ivory bangles), soaked in milk the night before', '1 set', 'MJ'], ['Chooda & Kalire', 'Kalire for the bride’s chooda', '1 pair', 'BJ'], ['Chooda & Kalire', 'Havan items for the chooda ceremony', '', 'BF'],
      ['Baraat & Milni', 'Ghodi, sehra and kalgi', '', 'GF'], ['Baraat & Milni', 'Dhol and band', '', 'GF'], ['Baraat & Milni', 'Milni gifts: blankets or shawls and shagun envelopes', 'One per milni pair', 'BF'], ['Baraat & Milni', 'Sehra bandi: sehra tied by the sisters', '', 'GM'],
      ['Wedding Ceremony', 'Anand Karaj: gurdwara, granthi and ragis booked, or a pandit for the pheras', '', 'BF'], ['Wedding Ceremony', 'Palla (scarf) for the laavan', '1', 'BM'], ['Wedding Ceremony', 'Karah prasad, or havan samagri for pheras', '', 'BM'], ['Wedding Ceremony', 'Rumalla and offering for the Guru Granth Sahib', '', 'BF'],
      ['Doli', 'Puffed rice (phulian) for the bride to throw back', '1 bowl', 'BM'], ['Doli', 'Coins to shower over the doli', '', 'BF'], ['Doli', 'Decorated doli car', '', 'GF'],
      ['Sangeet', 'Dholki, songbooks and boliyan', '', 'CR'], ['Reception', 'Stage, photographer and the couple’s entry song', '', 'WP']],
    tasks: [['Book the gurdwara and granthi, or the pandit, for the ceremony', 'Rituals & Pandit', 'BF', 'High', 150], ['Book dhol players for Jaggo and the Baraat', 'Venue & Vendors', 'CR', 'Medium', 75],
      ['Ask Mama ji to arrange the chooda and kalire', 'Rituals & Pandit', 'BM', 'High', 45], ['Order phulkaris for the Maiyan and the Doli', 'Shopping & Attire', 'BJ', 'Medium', 60], ['Book the ghodi; order sehra and kalgi', 'Venue & Vendors', 'GF', 'Medium', 45]]
  },
  marwari: {
    label: 'Marwari', icon: '🐪', blurb: 'Tilak, Ganpati Sthapana, Pithi Dastoor, Mayra, Nikasi, Toran, Phere, Bidaai', milni: true, drop: ['cocktail'],
    fns: [['Tilak', '11:00', 'Lunch', 1000, 'Traditional'], ['Ganpati Sthapana & Griha Shanti', '09:00', 'Breakfast', 400, 'Traditional'], ['Pithi Dastoor', '10:00', 'Lunch', 700, 'Yellow'], ['Mehndi', '16:00', 'High tea', 450, 'Leheriya'],
      ['Mehfil & Sangeet', '19:00', 'Dinner', 1600, 'Rajputi, bandhgala'], ['Mayra (Bhaat)', '12:00', 'Lunch', 900, 'Traditional'], ['Nikasi & Baraat', '17:00', 'Snacks only', 500, 'Safa and sherwani'],
      ['Toran & Jaimala', '19:30', 'Dinner', 1900, 'Traditional'], ['Phere', '22:00', 'No meal', 0, 'Traditional'], ['Bidaai', '06:00', 'Breakfast', 400, 'Traditional'], ['Reception', '20:00', 'Dinner', 1800, 'Formal']],
    rituals: [
      ['Tilak', 'Tilak thali: roli, chawal, coconut, sweets, dry fruits', '1', 'BF'], ['Tilak', 'Gifts for the groom: clothes, gold, cash in envelopes', '', 'BF'], ['Tilak', 'Sword (talwar) for the tilak', '1', 'BF'],
      ['Ganpati Sthapana & Griha Shanti', 'Ganesh idol, kalash and havan samagri', '', 'BM'], ['Ganpati Sthapana & Griha Shanti', 'Pandit and puja list', '', 'BF'],
      ['Pithi Dastoor', 'Pithi paste: haldi, chandan, besan, rose water', 'Both homes', 'BM'], ['Pithi Dastoor', 'Leheriya or yellow outfits for the women', '', 'BJ'], ['Pithi Dastoor', 'Bajot (low stool) and red cloth', '', 'BM'],
      ['Mehndi', 'Mehndi cones and artist', 'Bride + 20 guests', 'BM'],
      ['Mehfil & Sangeet', 'Folk singers or a ghoomar troupe', '', 'CR'],
      ['Mayra (Bhaat)', 'Invite the maternal family (Bhaat nyotna) with sweets', '', 'BM'], ['Mayra (Bhaat)', 'Chunari (odhni), clothes and jewellery from the maternal family', '', 'MJ'], ['Mayra (Bhaat)', 'Welcome thali for the Mayra family', '', 'BM'],
      ['Nikasi & Baraat', 'Ghodi, safa, sehra and sword', '', 'GF'], ['Nikasi & Baraat', 'Coconut and kalash for the Nikasi send-off', '', 'GM'], ['Nikasi & Baraat', 'Band and fireworks permissions', '', 'GF'],
      ['Toran & Jaimala', 'Toran over the bride’s entrance (the groom touches it with a neem stick or sword)', '1', 'BF'], ['Toran & Jaimala', 'Jaimala garlands', '2 + spares', 'BM'],
      ['Phere', 'Pandit, mandap and havan samagri', '', 'BF'], ['Phere', 'Gathbandhan cloth and mangalsutra', '', 'GM'], ['Phere', 'Kanyadaan thali', '', 'BF'], ['Phere', 'Paharavani gifts for both families', '', 'BF'],
      ['Bidaai', 'Rice and coins for the bride to throw back', '', 'BM'], ['Bidaai', 'Decorated car', '', 'GF'], ['Reception', 'Stage, photographer and the couple’s entry song', '', 'WP']],
    tasks: [['Fix the muhurat for Ganpati Sthapana and the phere with the pandit', 'Rituals & Pandit', 'BF', 'High', 150], ['Invite the maternal family for Mayra (Bhaat nyotna)', 'Guests & Invitations', 'BM', 'High', 60],
      ['Book the ghodi; arrange safa, sehra and sword for the Nikasi', 'Venue & Vendors', 'GF', 'Medium', 45], ['Order the toran for the bride’s entrance', 'Shopping & Attire', 'BF', 'Medium', 30], ['Prepare Paharavani gifts for both families', 'Shopping & Attire', 'BM', 'Medium', 30]]
  },
  gujarati: {
    label: 'Gujarati', icon: '🪘', blurb: 'Gol Dhana, Mandvo Mahurat, Pithi, Garba night, Mameru, Jaan, Hasta Melap', drop: ['cocktail', 'milni', 'sangeet'],
    fns: [['Gol Dhana', '11:00', 'Lunch', 900, 'Traditional'], ['Mandvo Mahurat', '09:00', 'Breakfast', 400, 'Traditional'], ['Pithi', '10:00', 'Lunch', 700, 'Yellow'], ['Mehndi', '16:00', 'High tea', 450, 'Green and floral'],
      ['Garba Night', '20:00', 'Dinner', 1400, 'Chaniya choli, kediyu'], ['Mameru', '12:00', 'Lunch', 900, 'Traditional'], ['Jaan & Ponkhvu', '18:00', 'Snacks only', 500, 'Sherwani'],
      ['Wedding Ceremony (Hasta Melap)', '20:00', 'Dinner', 1700, 'Panetar and gharchola'], ['Vidaai', '06:00', 'Breakfast', 400, 'Traditional'], ['Reception', '20:00', 'Dinner', 1800, 'Formal']],
    rituals: [
      ['Gol Dhana', 'Gol (jaggery) and dhana (coriander seeds)', '1 kg each', 'BM'], ['Gol Dhana', 'Chundadi (saree) and jewellery for the bride', '', 'GM'], ['Gol Dhana', 'Rings', '2', 'GF'],
      ['Mandvo Mahurat', 'Ganesh idol and kalash', '', 'BM'], ['Mandvo Mahurat', 'Manek stambh (mandap pole) and puja items', '', 'BF'], ['Mandvo Mahurat', 'Maharaj booked', '', 'BF'],
      ['Pithi', 'Pithi paste: haldi, chandan, rose water', 'Both homes', 'BM'], ['Mehndi', 'Mehndi cones and artist', 'Bride + 20 guests', 'BM'],
      ['Garba Night', 'Dholi and garba singers', '', 'CR'], ['Garba Night', 'Dandiya sticks for guests', '1 pair per guest', 'CR'], ['Garba Night', 'Garba playlist and sound', '', 'CR'],
      ['Mameru', 'Panetar (white saree with a red border)', '1', 'MJ'], ['Mameru', 'Chudo (ivory or red bangles) and nose ring', '', 'MJ'], ['Mameru', 'Gifts from the maternal family for the bride and her mother', '', 'MJ'],
      ['Jaan & Ponkhvu', 'Ponkhvu thali: ravaiyo (churner), musal, dhunsal, takli, diya', '1', 'BM'], ['Jaan & Ponkhvu', 'Clay pot (sampat) for the groom to break', '1', 'BM'], ['Jaan & Ponkhvu', 'Varghodo (groom’s horse) and dhol', '', 'GF'],
      ['Wedding Ceremony (Hasta Melap)', 'Gharchola saree for the bride', '1', 'GM'], ['Wedding Ceremony (Hasta Melap)', 'Varmala garlands', '2 + spares', 'BM'], ['Wedding Ceremony (Hasta Melap)', 'Antarpat cloth, madhuparka and havan items', '', 'BF'], ['Wedding Ceremony (Hasta Melap)', 'Mangalsutra and sindoor', '', 'GM'],
      ['Vidaai', 'Kanku (kumkum) and rice for the bride’s handprints', '', 'BM'], ['Vidaai', 'Decorated car', '', 'GF'], ['Reception', 'Stage, photographer and the couple’s entry song', '', 'WP']],
    tasks: [['Fix the Mandvo Mahurat and Hasta Melap timings with the maharaj', 'Rituals & Pandit', 'BF', 'High', 150], ['Book the dholi and garba singers for the Garba night', 'Venue & Vendors', 'CR', 'High', 90],
      ['Mameru: confirm panetar, gharchola and chudo with Mama ji’s family', 'Shopping & Attire', 'BM', 'High', 60], ['Buy dandiya sticks for the guests', 'Shopping & Attire', 'CR', 'Low', 30], ['Put together the ponkhvu thali', 'Rituals & Pandit', 'BM', 'Medium', 20], ['Book outfits for the Pithi, Mehndi and the Garba night', 'Shopping & Attire', 'B', 'Medium', 110]]
  },
  bengali: {
    label: 'Bengali', icon: '🐟', blurb: 'Ashirbad, Aiburobhaat, Gaye Holud, Bor Jatri, Subho Drishti, Basar Ghar, Bou Bhaat', drop: ['cocktail', 'milni', 'sangeet', 'baraat route'],
    fns: [['Ashirbad', '11:00', 'Lunch', 900, 'Traditional'], ['Aiburobhaat', '13:00', 'Lunch', 800, 'Traditional'], ['Dodhi Mangal', '05:30', 'Breakfast', 300, 'Simple'], ['Gaye Holud', '10:00', 'Lunch', 700, 'Yellow saree, dhoti'],
      ['Bor Jatri & Bor Boron', '18:00', 'Snacks only', 500, 'Dhoti-panjabi'], ['Wedding Ceremony (Subho Drishti)', '20:00', 'Dinner', 1600, 'Red Banarasi, topor and mukut'], ['Basar Ghar', '23:00', 'No meal', 0, 'Comfortable'],
      ['Bashi Biye & Bidaai', '09:00', 'Breakfast', 400, 'Traditional'], ['Bou Bhaat', '20:00', 'Dinner', 1700, 'Formal']],
    rituals: [
      ['Ashirbad', 'Dhaan (paddy) and durba grass', '', 'BM'], ['Ashirbad', 'Gold jewellery and saree / dhoti blessings', '', 'GM'], ['Ashirbad', 'Sweets: sandesh and rosogolla', '', 'BF'],
      ['Aiburobhaat', 'Favourite dishes for the last bachelor meal', '', 'BM'],
      ['Dodhi Mangal', 'Doi (curd) and chire (flattened rice)', '', 'BM'], ['Dodhi Mangal', 'Holy water (jol shoha) brought by the women', '', 'BJ'],
      ['Gaye Holud', 'Turmeric paste from the groom’s haldi', '', 'GM'], ['Gaye Holud', 'Tattva: a rui fish, saree, sweets, sindoor, alta from the groom’s side', '', 'GM'], ['Gaye Holud', 'Shankha-pola (conch and red bangles) and loha (iron bangle)', '1 set', 'BM'],
      ['Bor Jatri & Bor Boron', 'Baran dala: welcome plate with diya, dhaan and durba', '1', 'BM'], ['Bor Jatri & Bor Boron', 'Conch shells and ulu for the welcome', '', 'BJ'],
      ['Wedding Ceremony (Subho Drishti)', 'Topor (groom) and mukut (bride)', '', 'GM'], ['Wedding Ceremony (Subho Drishti)', 'Paan pata (betel leaves) for Subho Drishti', '2', 'BM'], ['Wedding Ceremony (Subho Drishti)', 'Piri (wooden seat) carried by the brothers', '1', 'CR'],
      ['Wedding Ceremony (Subho Drishti)', 'Chandan for the bride’s face', '', 'BJ'], ['Wedding Ceremony (Subho Drishti)', 'Sindoor and gaatchhora cloth', '', 'GM'], ['Wedding Ceremony (Subho Drishti)', 'Purohit and yagna items for Sampradan', '', 'BF'],
      ['Basar Ghar', 'Games and songs for the night', '', 'CR'],
      ['Bashi Biye & Bidaai', 'Rice and coins for Kanakanjali', '1 handful', 'BM'], ['Bashi Biye & Bidaai', 'Decorated car', '', 'GF'],
      ['Bou Bhaat', 'New saree and food plate for Bhaat Kapor', '', 'GM'], ['Bou Bhaat', 'Menu and guest list at the groom’s home', '', 'GF']],
    tasks: [['Book the purohit and fix the lagna (auspicious time)', 'Rituals & Pandit', 'BF', 'High', 150], ['Order topor and mukut', 'Shopping & Attire', 'GM', 'Medium', 45],
      ['Buy shankha-pola and loha for the bride', 'Shopping & Attire', 'BM', 'High', 45], ['Plan the Aiburobhaat menu', 'Functions & Events', 'BM', 'Low', 20], ['Arrange the piri and paan pata for Subho Drishti', 'Rituals & Pandit', 'BJ', 'Medium', 15],
      ['Pack the tattva (gifts) for the other family', 'Shopping & Attire', 'GM', 'Medium', 3], ['Plan the Bou Bhaat menu and guest list', 'Functions & Events', 'GF', 'Medium', 60], ['Book outfits for the Ashirbad and Gaye Holud', 'Shopping & Attire', 'B', 'Medium', 110], ['Plan the Bor Jatri route and cars', 'Travel & Stay', 'GF', 'Medium', 30]]
  },
  south: {
    label: 'South Indian', icon: '🌴', blurb: 'Nichayathartham, Pandakaal, Nalangu, Kashi Yatra, Oonjal, Muhurtham', drop: ['cocktail', 'milni', 'sangeet', 'baraat route'],
    fns: [['Nichayathartham', '11:00', 'Lunch', 900, 'Silk sarees, veshti'], ['Pandakaal Muhurtham', '08:00', 'Breakfast', 300, 'Traditional'], ['Sumangali Prarthanai', '11:00', 'Lunch', 700, 'Madisar or silk saree'],
      ['Nalangu', '16:00', 'High tea', 450, 'Traditional'], ['Mehendi', '17:00', 'High tea', 450, 'Floral'], ['Janavasam (groom’s welcome)', '18:00', 'Dinner', 1400, 'Suit or sherwani'],
      ['Kashi Yatra & Oonjal', '06:30', 'Breakfast', 400, 'Veshti and angavastram'], ['Muhurtham', '08:00', 'Lunch', 1200, 'Koorai (9-yard silk) saree'], ['Reception', '19:00', 'Dinner', 1800, 'Formal']],
    rituals: [
      ['Nichayathartham', 'Thamboolam: betel leaves, areca nuts, coconut, bananas, turmeric, kumkum', '2 plates', 'BM'], ['Nichayathartham', 'Silk saree and jewellery for the bride', '', 'GM'], ['Nichayathartham', 'Lagna patrika reading by the priest', '', 'BF'],
      ['Pandakaal Muhurtham', 'Bamboo pole, turmeric, kumkum and flowers', '', 'BF'],
      ['Sumangali Prarthanai', 'Saree gifts for the sumangalis', '9', 'BM'], ['Sumangali Prarthanai', 'Banana leaves for the feast', '', 'BM'],
      ['Nalangu', 'Turmeric and kumkum paste, papads to break, coconut to roll', '', 'BJ'], ['Mehendi', 'Mehendi cones and artist', 'Bride + 20 guests', 'BM'],
      ['Janavasam (groom’s welcome)', 'Decorated car and nadaswaram for the procession', '', 'BF'], ['Janavasam (groom’s welcome)', 'Aarti plate to welcome the groom', '', 'BM'],
      ['Kashi Yatra & Oonjal', 'Kashi Yatra: umbrella, hand fan, walking stick, slippers, a book', '1 set', 'GF'], ['Kashi Yatra & Oonjal', 'Decorated swing (oonjal)', '1', 'BF'], ['Kashi Yatra & Oonjal', 'Coloured rice balls (pacchai pidi suthal), milk and banana', '', 'BM'],
      ['Muhurtham', 'Thaali (mangalsutra) on yellow thread', '1', 'GM'], ['Muhurtham', 'Koorai saree (9-yard silk)', '1', 'GM'], ['Muhurtham', 'Metti (toe rings)', '1 pair', 'GM'], ['Muhurtham', 'Nadaswaram and thavil artists', '', 'BF'],
      ['Muhurtham', 'Banana trees and kolam at the entrance', '', 'WP'], ['Muhurtham', 'Homam items and the vadhyar (priest)', '', 'BF'], ['Muhurtham', 'Thamboolam bags for guests', 'One per family', 'BM'],
      ['Reception', 'Stage, photographer and the couple’s entry song', '', 'WP']],
    tasks: [['Fix the muhurtham time with the vadhyar (priest)', 'Rituals & Pandit', 'BF', 'High', 180], ['Book nadaswaram and thavil artists', 'Venue & Vendors', 'BF', 'High', 120],
      ['Buy the koorai saree and the thaali', 'Shopping & Attire', 'GM', 'High', 60], ['Gather the Kashi Yatra items: umbrella, fan, walking stick, slippers', 'Rituals & Pandit', 'GF', 'Low', 20],
      ['Pack thamboolam bags for guests', 'Shopping & Attire', 'BM', 'Medium', 10], ['Book banana trees and a kolam artist for the venue', 'Venue & Vendors', 'WP', 'Low', 15], ['Book outfits for the Nalangu, Mehendi and Janavasam', 'Shopping & Attire', 'B', 'Medium', 110], ['Plan the Janavasam procession route and cars', 'Travel & Stay', 'BF', 'Medium', 30]]
  }
};
const TRAD_KEYS = Object.keys(TRADITIONS);

/** Functions, rituals, catering and tasks for a tradition, as rows to add (no ids yet). Pure. */
function traditionRows(key, sampleTasks) {
  const t = TRADITIONS[key]; if (!t || !t.fns) return null;
  const who = k => TW[k] || k || '';
  const drop = (t.drop || []).map(w => w.toLowerCase());
  return {
    functions: t.fns.map(f => ({ name: f[0], active: 'Yes', time: f[1], dress: f[4] || '' })),
    perFn: Object.fromEntries(t.fns.map(f => [f[0], { meal: f[2], cost: f[3] }])),
    rituals: t.rituals.map(r => ({ fn: r[0], item: r[1], qty: r[2] || '', who: who(r[3]), status: 'To arrange' })),
    tasks: (sampleTasks || []).filter(x => !drop.some(w => String(x.task || '').toLowerCase().indexOf(w) >= 0))
      .concat(t.tasks.map(x => ({ task: x[0], cat: x[1], who: who(x[2]), priority: x[3], status: 'Not Started', daysBefore: x[4] }))),
    milni: !!t.milni
  };
}

/** A fresh plan for a tradition ('north' or unknown: the planner's usual sample). */
function traditionState(key) {
  const st = freshState();
  const r = traditionRows(key, st.tasks);
  st.settings.tradition = r ? key : 'north';
  if (!r) return st;
  const ids = rows => rows.map(x => (x.id ? x : Object.assign({ id: uid() }, x)));
  st.functions = ids(r.functions); st.rituals = ids(r.rituals); st.tasks = ids(r.tasks);
  st.cat.perFn = r.perFn;
  if (!r.milni) { st.milni = []; st.features = Object.assign({}, st.features, { milni: false }); }
  return st;
}

/** Adds a second tradition's functions and rituals to the plan (for a wedding of two traditions). Returns how many. */
function addTradition(key) {
  const r = traditionRows(key, []); if (!r) return { fns: 0, rituals: 0, tasks: 0 };
  const have = new Set(S.functions.map(f => String(f.name || '').trim().toLowerCase()));
  const fns = r.functions.filter(f => !have.has(f.name.toLowerCase()));
  const newFn = new Set(fns.map(f => f.name));
  const rits = r.rituals.filter(x => newFn.has(x.fn));
  const haveT = new Set(S.tasks.map(t => String(t.task || '').trim().toLowerCase()));
  const tasks = r.tasks.filter(t => !haveT.has(t.task.toLowerCase()));
  fns.forEach(f => { S.functions.push(Object.assign({ id: uid() }, f)); if (!S.cat.perFn[f.name]) S.cat.perFn[f.name] = r.perFn[f.name]; });
  rits.forEach(x => S.rituals.push(Object.assign({ id: uid() }, x)));
  tasks.forEach(t => S.tasks.push(Object.assign({ id: uid() }, t)));
  return { fns: fns.length, rituals: rits.length, tasks: tasks.length };
}

/** The tradition picker: cards for each, then `done(key)`. */
function traditionPicker(title, note, done, skipLabel) {
  const m = modal('<h2>' + esc(title) + '</h2><p class="note" style="margin-top:0">' + note + '</p><div class="trads">' +
    TRAD_KEYS.map(k => '<button class="trad" data-tr="' + k + '"><span class="ti">' + TRADITIONS[k].icon + '</span><b>' + esc(TRADITIONS[k].label) + '</b><small>' + esc(TRADITIONS[k].blurb) + '</small></button>').join('') + '</div>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>' + esc(skipLabel || 'Cancel') + '</button></div>');
  m.classList.add('trad-m'); // above the sign-up screen too
  $('[data-x]', m).onclick = () => m.remove();
  $$('[data-tr]', m).forEach(b => b.onclick = () => { m.remove(); done(b.dataset.tr); });
  return m;
}

document.addEventListener('click', e => {
  if (!e.target.closest('[data-addtrad]') || RO()) return;
  traditionPicker('Add a tradition', 'Adds its functions, ritual checklist and tasks to your plan. Functions and tasks you already have are skipped; nothing is taken out.', k => {
    const before = { functions: copy(S.functions), rituals: copy(S.rituals), tasks: copy(S.tasks), perFn: copy(S.cat.perFn) };
    const n = addTradition(k);
    if (!n.fns && !n.rituals && !n.tasks) return toast('Your plan already has everything from ' + TRADITIONS[k].label);
    const u = undoFn('Added ' + TRADITIONS[k].label + ' functions', () => { S.functions = before.functions; S.rituals = before.rituals; S.tasks = before.tasks; S.cat.perFn = before.perFn; dirty(); renderAll(); });
    dirty(); renderAll();
    toast('Added ' + n.fns + ' function' + (n.fns === 1 ? '' : 's') + ', ' + n.rituals + ' ritual items and ' + n.tasks + ' tasks', 'Undo', () => undo(u));
  });
});
