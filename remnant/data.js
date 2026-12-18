// REMNANT — game data: tech tree, clues, omens, doom types.
// Effect codes: r=research %, s=stability, f=faith, p=population capacity,
// m=military power, l=army loyalty, k=calm (fear reduction),
// V/D/C/A = protection % vs Plague / Cataclysm / Impact / Invasion, X = all four.

const DOOMS = {
  V: { key: 'V', name: 'The Grey Plague', short: 'Plague', icon: '🦠', color: '#7dff9a',
       desc: 'An ancient virus, thawed from the ice, that spreads for weeks before the first cough.' },
  D: { key: 'D', name: 'The Great Rupture', short: 'Cataclysm', icon: '🌋', color: '#ff8a3d',
       desc: 'A supervolcano tears the continent open; megaquakes and ash follow.' },
  C: { key: 'C', name: 'Wormwood', short: 'Impact', icon: '☄️', color: '#ffd76a',
       desc: 'A dark comet, unseen until too late, on a collision course with the world.' },
  A: { key: 'A', name: 'The Harvest', short: 'Invasion', icon: '👽', color: '#c77dff',
       desc: 'Ships from beyond the stars come to take the world and everyone on it.' },
};

const BRANCHES = [
  { id: 'civ',   name: 'Civilization', color: '#e0b060' },
  { id: 'sci',   name: 'Science & Space', color: '#5fb4ff' },
  { id: 'faith', name: 'Faith', color: '#c9a0ff' },
  { id: 'fort',  name: 'Fortify', color: '#a9b4c0' },
  { id: 'med',   name: 'Medicine', color: '#5fe0a0' },
  { id: 'mil',   name: 'Military', color: '#ff6b5f' },
];

const ERAS = ['Dawn', 'Tribal', 'Ancient', 'Classical', 'Renaissance', 'Industrial', 'Atomic', 'Future'];
const ERA_COST = [0, 9, 18, 30, 48, 72, 100, 125];

// [id, name, branch, era, prereqs, effects, description, extra]
const TECH_ROWS = [
  // ---- Starting knowledge
  ['fire', 'Fire', 'civ', 0, [], 's2', 'Warmth, cooked food, and a circle to gather around.'],
  ['tents', 'Hide Tents', 'civ', 0, [], 'p0', 'Shelter that moves with the herds.'],
  ['hunting', 'Hunting', 'civ', 0, [], 'p0', 'Spears, tracking, and wild game.'],

  // ---- Civilization
  ['agri', 'Agriculture', 'civ', 1, ['hunting'], 'p1500', 'Plant seed, wait, harvest. People stop wandering.'],
  ['oral', 'Oral Tradition', 'civ', 1, ['fire'], 'r10 s2', 'Stories carry knowledge across generations.'],
  ['pottery', 'Pottery', 'civ', 1, ['fire'], 'p300', 'Store grain and water.'],
  ['huts', 'Mud-Brick Huts', 'civ', 1, ['tents'], 'p600 s3', 'Permanent homes. The first village.'],
  ['husbandry', 'Animal Husbandry', 'civ', 2, ['agri'], 'p1200', 'Herds that do not run away.'],
  ['writing', 'Writing', 'civ', 2, ['oral', 'pottery'], 'r15', 'Knowledge that outlives the one who knew it.'],
  ['wheel', 'The Wheel', 'civ', 2, ['pottery'], 'r5 p500', 'Carts, trade, and the potter\'s wheel.'],
  ['bronze', 'Bronze Working', 'civ', 2, ['pottery'], 'm1', 'Tools and blades of bronze.'],
  ['masonry', 'Masonry', 'civ', 2, ['huts'], 'p500 s2', 'Cut stone that lasts for centuries.'],
  ['laws', 'Code of Laws', 'civ', 2, ['writing'], 's8', 'Written law: the same rule for everyone.'],
  ['math', 'Mathematics', 'civ', 3, ['writing'], 'r10', 'Numbers, geometry, and proof.'],
  ['irrigation', 'Irrigation', 'civ', 3, ['agri', 'masonry'], 'p2500', 'Canals turn dry land green.'],
  ['iron', 'Iron Working', 'civ', 3, ['bronze'], 'm1 p500', 'Hard, cheap, everywhere.'],
  ['currency', 'Currency', 'civ', 3, ['laws', 'bronze'], 's3 p1000', 'Coins make trade simple.'],
  ['philosophy', 'Philosophy', 'civ', 3, ['math', 'laws'], 'r15 f-3', 'Questioning everything, including the gods.'],
  ['engineering', 'Engineering', 'civ', 3, ['masonry', 'math'], 'p1500', 'Aqueducts, arches, and roads.'],
  ['printing', 'Printing Press', 'civ', 4, ['philosophy'], 'r20', 'Books for everyone.'],
  ['universities', 'Universities', 'civ', 4, ['printing'], 'r20', 'Scholars gathered under one roof.'],
  ['banking', 'Banking', 'civ', 4, ['currency', 'universities'], 's3 p2000', 'Credit fuels ambition.'],
  ['steam', 'Steam Engine', 'civ', 4, ['iron', 'engineering'], 'r5 p2500', 'Fire made to do work.'],
  ['democracy', 'Representative Government', 'civ', 5, ['banking', 'printing'], 's10 l10', 'The people choose. Armies answer to them.'],
  ['industry', 'Industrialization', 'civ', 5, ['steam', 'banking'], 'p8000 r10 s-4', 'Factories, cities, smoke.'],
  ['electricity', 'Electricity', 'civ', 5, ['scimethod', 'industry'], 'r20 p5000', 'Light without flame.'],
  ['media', 'Mass Media', 'civ', 6, ['electricity'], 's4', 'Radio and screens. Calm spreads fast — and so does panic.'],
  ['computers', 'Computers', 'civ', 6, ['electricity', 'math'], 'r30', 'Machines that think in numbers.'],
  ['internet', 'The Internet', 'civ', 6, ['computers', 'media'], 'r30 f-5 V0.5', 'Every mind connected.'],
  ['ai', 'Artificial Intelligence', 'civ', 7, ['internet'], 'r50 X0.5', 'Research at the speed of thought.'],
  ['fusion', 'Fusion Power', 'civ', 7, ['fission', 'ai'], 'r10 p10000 X0.5', 'A star in a bottle. Limitless energy.'],

  // ---- Science & Space
  ['starlore', 'Star Lore', 'sci', 2, ['oral'], '', 'Elders read the night sky. CLUE: watch the heavens for omens.', { clue: 'sky' }],
  ['astronomy', 'Astronomy', 'sci', 3, ['starlore', 'math'], 'C0.2', 'Charting the planets and their paths.'],
  ['scimethod', 'Scientific Method', 'sci', 4, ['universities'], 'r25 f-5', 'Test it. Measure it. Repeat it.'],
  ['telescope', 'Telescope', 'sci', 4, ['astronomy', 'universities'], 'C0.3', 'The sky up close.'],
  ['chemistry', 'Chemistry', 'sci', 5, ['scimethod'], 'p500', 'What things are made of, and how they change.'],
  ['physics', 'Physics', 'sci', 5, ['scimethod', 'telescope'], 'r5', 'Motion, force, energy.'],
  ['seismo', 'Seismograph', 'sci', 5, ['physics', 'engineering'], 'D0.5', 'Listening to the earth. CLUE: is something stirring below?', { clue: 'seismo' }],
  ['flight', 'Flight', 'sci', 6, ['physics', 'industry'], 'r5', 'Wings of canvas, then of steel.'],
  ['rocketry', 'Rocketry', 'sci', 6, ['flight', 'chemistry'], '', 'Controlled explosions pointed upward. They do not always behave.', { risky: true }],
  ['fission', 'Nuclear Fission', 'sci', 6, ['physics', 'electricity'], 'r10 p3000', 'Split the atom. Power — and danger.', { risky: true }],
  ['radiotele', 'Radio Telescope', 'sci', 6, ['telescope', 'electricity'], '', 'Listening to the stars. CLUE: is anyone out there?', { clue: 'radio' }],
  ['satellites', 'Satellites', 'sci', 6, ['rocketry', 'computers'], 'C0.5 D0.5', 'Eyes in orbit; early warning.'],
  ['spaceprog', 'Space Program', 'sci', 7, ['satellites'], 'r5', 'Crewed missions beyond the sky.', { risky: true }],
  ['tracking', 'Asteroid Tracking', 'sci', 7, ['radiotele', 'satellites'], 'C2', 'Map every rock that crosses our orbit. CLUE: is something falling?', { clue: 'tracking' }],
  ['station', 'Orbital Station', 'sci', 7, ['spaceprog'], 'V0.5 D1 C1 A0.5', 'A permanent home above the world.'],
  ['impactor', 'Kinetic Impactor', 'sci', 7, ['tracking', 'rocketry'], 'C12', 'Ram an incoming body off course. (Stronger with a Nuclear Arsenal.)', { risky: true }],
  ['moonbase', 'Moon Base', 'sci', 7, ['station'], 'V1 D1.5 C1.5 A1', 'A colony on the Moon.'],
  ['mars', 'Mars Colony', 'sci', 7, ['moonbase', 'hydroponics'], 'V2 D4 C4 A2', 'A second world, small and red.'],
  ['cryo', 'Cryosleep', 'sci', 7, ['station', 'genetics'], '', 'Sleep through the centuries between stars.'],
  ['fusiondrive', 'Fusion Drive', 'sci', 7, ['fusion', 'station'], '', 'An engine for crossing light-years.'],
  ['ark', 'Generation Ark', 'sci', 7, ['fusiondrive', 'cryo'], '', 'A city-ship for a fraction of humanity.', { cost: 1.3 }],
  ['launch', 'Ark Launch', 'sci', 7, ['ark'], '', 'Light the engines and leave. A plague aboard or hunters in the dark could doom the Ark.', { risky: true, cost: 1.3 }],
  ['shield', 'Planetary Shield', 'sci', 7, ['fusion', 'station'], 'C6 A4', 'A fusion-powered barrier over the cities.', { cost: 1.3 }],

  // ---- Faith
  ['shaman', 'Ancestor Rites', 'faith', 1, ['fire'], 'f10 s2', 'Honoring those who came before.'],
  ['altar', 'Sacred Altar', 'faith', 1, ['shaman'], 'f5 s2', 'A place set apart for God.'],
  ['seers', 'Seers & Dreamers', 'faith', 2, ['shaman', 'oral'], 'f3', 'Some dream of what is coming. CLUE: what is the doom\'s nature?', { clue: 'life' }],
  ['covenant', 'The Covenant', 'faith', 2, ['altar', 'writing'], 'f10', 'A binding promise with God. Obedience will now be tested.'],
  ['commandments', 'Commandments', 'faith', 3, ['covenant', 'laws'], 's6 f5', 'Ten words carved in stone.'],
  ['tabernacle', 'Tabernacle', 'faith', 3, ['covenant'], 'f6', 'A tent of meeting that travels with the people.'],
  ['sabbath', 'Sabbath Rest', 'faith', 3, ['commandments'], 's5 f4', 'One day in seven belongs to God.'],
  ['judges', 'Judges', 'faith', 3, ['commandments'], 's5 l5', 'Wise leaders raised up in crisis.'],
  ['priesthood', 'Priesthood', 'faith', 4, ['tabernacle'], 'f6', 'A tribe set apart to serve.'],
  ['psalms', 'Psalms & Worship', 'faith', 4, ['priesthood'], 'f4 k6', 'Songs in the night.'],
  ['temple', 'The Temple', 'faith', 4, ['priesthood', 'engineering'], 'f8 s3', 'A house of stone and gold.'],
  ['charity', 'Almsgiving', 'faith', 4, ['commandments', 'currency'], 's4 X0.5', 'Care for the widow, orphan, and stranger.'],
  ['refuge', 'Cities of Refuge', 'faith', 5, ['judges', 'temple'], 's2 X1', 'Sanctuary cities, open to all who flee.'],
  ['prophets', 'Prophets', 'faith', 5, ['temple', 'seers'], 'f4', 'They speak hard truths. CLUE: a vision of the doom itself.', { clue: 'prophets' }],
  ['scripture', 'Scripture Canon', 'faith', 5, ['prophets', 'printing'], 'f6', 'The word, written and shared.'],
  ['missions', 'Missions', 'faith', 6, ['scripture'], 'f5 s2', 'Carry the message to every village.'],
  ['watchmen', 'Watchmen on the Walls', 'faith', 6, ['prophets'], 'k8', 'They keep watch through the night. CLUE: what will save us.', { clue: 'watchmen' }],
  ['revival', 'Great Revival', 'faith', 6, ['missions'], 'f12 s4', 'A wave of faith sweeps the land.'],
  ['repentance', 'Day of Repentance', 'faith', 6, ['revival'], 'f6', 'Unlocks the "Fast & Repent" edict.'],
  ['remnant', 'The Remnant Covenant', 'faith', 7, ['repentance', 'watchmen'], '', 'Ask God to spare a faithful remnant. Only answered if faith is very high (60+) when the end comes, and stronger the more the people have obeyed.', { cost: 1.3 }],

  // ---- Fortify
  ['palisade', 'Palisades', 'fort', 1, ['tents'], 'A0.3 s2', 'Sharpened logs around the camp.'],
  ['walls', 'Stone Walls', 'fort', 2, ['palisade', 'masonry'], 'A0.5 D0.3 s2', 'Walls that stand for generations.'],
  ['granary', 'Granaries', 'fort', 2, ['agri', 'pottery'], 'V0.3 D0.8 C0.5 A0.3 p500', 'Grain stored against lean years.'],
  ['cistern', 'Cisterns', 'fort', 3, ['irrigation'], 'D0.5 C0.3 p500', 'Water stored underground.'],
  ['castle', 'Castles', 'fort', 4, ['walls', 'engineering'], 'A1 D0.5 m1', 'Keeps, moats, towers.'],
  ['quarantine', 'Quarantine Laws', 'fort', 4, ['laws', 'medicine'], 'V2 s-2', 'Forty days apart. Unpopular. Effective.'],
  ['cellars', 'Storm Cellars', 'fort', 4, ['engineering'], 'D1.5 C0.5', 'A hole to hide in when the sky turns.'],
  ['concrete', 'Concrete', 'fort', 5, ['engineering', 'chemistry'], 'D0.5 C0.5', 'Liquid stone.'],
  ['seedvault', 'Seed Vault', 'fort', 5, ['granary', 'concrete'], 'X1', 'Every crop, frozen in a mountain.'],
  ['shelters', 'Fallout Shelters', 'fort', 6, ['concrete', 'fission'], 'V0.5 D2 C2.5 A1.5', 'Sealed rooms, stocked for years.'],
  ['hydroponics', 'Hydroponics', 'fort', 6, ['chemistry', 'electricity'], 'V0.5 D1.5 C1.5 A1 p3000', 'Food without sunlight or soil.'],
  ['airfilter', 'Air Filtration', 'fort', 6, ['chemistry', 'industry'], 'V2 D1.5 C1', 'Clean air, whatever is outside.'],
  ['seismic', 'Seismic Engineering', 'fort', 6, ['concrete', 'seismo'], 'D4', 'Buildings that bend instead of break.'],
  ['undercity', 'Underground Cities', 'fort', 7, ['shelters', 'hydroponics'], 'V1 D5 C5 A3 s-3', 'Whole cities beneath the rock.'],
  ['biodomes', 'Sealed Biodomes', 'fort', 7, ['undercity', 'airfilter'], 'V4 D3 C3 A1', 'Closed worlds under glass, nothing gets in.'],
  ['deepvault', 'Deep Vault Network', 'fort', 7, ['undercity', 'ai'], 'V3 D6 C6 A4', 'Linked vaults miles down, run by AI.', { cost: 1.3 }],

  // ---- Medicine
  ['herbal', 'Herbalism', 'med', 1, ['hunting'], 'V0.3 p200', 'Willow bark, poultices, and know-how.'],
  ['medicine', 'Medicine', 'med', 2, ['herbal', 'writing'], 'V0.5 p500', 'Physicians and their written remedies.'],
  ['sanitation', 'Sanitation', 'med', 3, ['medicine', 'engineering'], 'V1.5 p1500', 'Sewers and clean water.'],
  ['germ', 'Germ Theory', 'med', 5, ['sanitation', 'scimethod'], 'V1', 'Tiny living things cause disease. CLUE: survey ancient microbes.', { clue: 'germ' }],
  ['vaccine', 'Vaccination', 'med', 5, ['germ'], 'V3 p2000', 'Teach the body to fight before the fight.'],
  ['antibiotics', 'Antibiotics', 'med', 6, ['germ', 'chemistry'], 'V1.5 p3000', 'Mold that kills bacteria.'],
  ['epidem', 'Epidemiology', 'med', 6, ['vaccine', 'math'], 'V2', 'Track how sickness moves through a people.'],
  ['hospitals', 'Hospital Network', 'med', 6, ['antibiotics', 'electricity'], 'V2 D1 C0.5 A0.5 s3', 'Care for the wounded, whatever wounded them.'],
  ['genetics', 'Genetics', 'med', 6, ['antibiotics', 'computers'], 'V1', 'Read the code of life.'],
  ['biolab', 'Biocontainment Labs', 'med', 7, ['genetics'], 'V1', 'Study what kills safely. Lets you screen Ark passengers for disease.', { risky: true }],
  ['mrna', 'mRNA Platform', 'med', 7, ['genetics', 'epidem'], 'V6', 'Design a vaccine in days.'],
  ['warning', 'Pandemic Early Warning', 'med', 7, ['epidem', 'internet'], 'V3', 'Every cough, everywhere, watched.'],
  ['univvax', 'Universal Vaccine', 'med', 7, ['mrna', 'biolab'], 'V12', 'One shot against any virus.', { cost: 1.3 }],

  // ---- Military
  ['spears', 'Spears & Bows', 'mil', 1, ['hunting'], 'A0.3 m1', 'Hunting tools turned on enemies.'],
  ['warriors', 'Warrior Caste', 'mil', 2, ['spears', 'bronze'], 'A0.5 m1 l-3', 'Men who only fight.'],
  ['chariots', 'Chariots', 'mil', 3, ['wheel', 'warriors'], 'A0.5 m1', 'Speed and terror.'],
  ['army', 'Standing Army', 'mil', 3, ['iron', 'laws'], 'A1 m2 s2', 'Professional soldiers. Unlocks Martial Law.'],
  ['navy', 'Navy', 'mil', 4, ['army', 'engineering'], 'A0.5 m1', 'Command of the seas.'],
  ['gunpowder', 'Gunpowder', 'mil', 4, ['army', 'math'], 'A1 m1', 'Black powder changes everything.', { risky: true }],
  ['academy', 'Military Academy', 'mil', 5, ['gunpowder', 'universities'], 'l15 m1', 'Officers trained in duty — and in obedience to civilian rule.'],
  ['artillery', 'Artillery', 'mil', 5, ['gunpowder', 'industry'], 'A1.5 m2', 'Guns that reach for miles.'],
  ['tanks', 'Tanks', 'mil', 6, ['artillery', 'electricity'], 'A2 m2', 'Armored fortresses on treads.'],
  ['airforce', 'Air Force', 'mil', 6, ['flight', 'tanks'], 'A2.5 m2', 'Control of the skies.'],
  ['arsenal', 'Nuclear Arsenal', 'mil', 6, ['fission', 'rocketry'], 'A3 C2 m3 l-5 s-3', 'The power to end cities. Or deflect a comet.', { risky: true }],
  ['sigint', 'Signals Intelligence', 'mil', 6, ['radiotele', 'computers'], 'A1', 'Decode an enemy\'s chatter. CLUE: how would an enemy hunt us?', { clue: 'sigint' }],
  ['missiledef', 'Missile Defense', 'mil', 7, ['arsenal', 'satellites'], 'A3 C1 m1', 'Shoot down what falls from the sky.'],
  ['coalition', 'Global Coalition Command', 'mil', 7, ['internet', 'academy'], 'V1 D1 C1 A4 l10 s3', 'Every army under one accountable command.'],
  ['orbdef', 'Orbital Defense Platforms', 'mil', 7, ['missiledef', 'station'], 'A7 C3 m2', 'Weapons in orbit. Can escort the Ark.'],
  ['dew', 'Directed Energy Weapons', 'mil', 7, ['orbdef', 'fusion'], 'A8 m2', 'Beams of light that burn through hulls.', { cost: 1.3 }],
];

const TECHS = {};
const TECH_LIST = [];
for (const [id, name, branch, era, req, eff, desc, extra] of TECH_ROWS) {
  const fx = { r: 0, s: 0, f: 0, p: 0, m: 0, l: 0, k: 0, V: 0, D: 0, C: 0, A: 0 };
  for (const tok of (eff || '').split(/\s+/).filter(Boolean)) {
    const code = tok[0], val = parseFloat(tok.slice(1));
    if (code === 'X') { fx.V += val; fx.D += val; fx.C += val; fx.A += val; }
    else fx[code] += val;
  }
  const t = { id, name, branch, era, req, fx, desc, ...(extra || {}) };
  t.cost = Math.round(ERA_COST[era] * (t.cost || 1));
  TECHS[id] = t;
  TECH_LIST.push(t);
}
const START_TECHS = ['fire', 'tents', 'hunting'];

// ---- Clues. Each clue tells the truth; decode it to learn it.
// kind: 'caesar' (dial a shift), 'anagram' (unscramble the key word), 'sequence' (number lock)
const CLUES = {
  sky: { src: 'Star Lore', kind: 'caesar', tier: 1,
    make: d => (d === 'C' || d === 'A')
      ? { text: 'THE DOOM WILL DESCEND FROM THE STARS', rule: ['V', 'D'] }
      : { text: 'THE STARS ARE INNOCENT THE DOOM IS EARTHBORN', rule: ['C', 'A'] } },
  life: { src: 'Seers & Dreamers', kind: 'caesar', tier: 1,
    make: d => (d === 'V' || d === 'A')
      ? { text: 'IT IS ALIVE AND IT HUNGERS', rule: ['D', 'C'] }
      : { text: 'IT HAS NO MIND ONLY FURY', rule: ['V', 'A'] } },
  germ: { src: 'Germ Theory', kind: 'anagram', tier: 2,
    make: d => d === 'V'
      ? { word: 'PLAGUE', text: 'Ice cores hold an ancient PLAGUE, and it is waking.', confirm: 'V' }
      : { word: 'STERILE', text: 'The ancient samples are STERILE. It is not a plague.', rule: ['V'] } },
  seismo: { src: 'Seismograph', kind: 'anagram', tier: 2,
    make: d => d === 'D'
      ? { word: 'MAGMA', text: 'Pressure is building. MAGMA swells beneath the continent.', confirm: 'D' }
      : { word: 'STILL', text: 'The deep earth is STILL. No cataclysm brews below.', rule: ['D'] } },
  radio: { src: 'Radio Telescope', kind: 'anagram', tier: 2,
    make: d => d === 'A'
      ? { word: 'SIGNAL', text: 'An artificial SIGNAL is approaching, and it grows louder each night.', confirm: 'A' }
      : { word: 'SILENT', text: 'The heavens are SILENT. No one is coming.', rule: ['A'] } },
  tracking: { src: 'Asteroid Tracking', kind: 'anagram', tier: 2,
    make: d => d === 'C'
      ? { word: 'COMET', text: 'A dark COMET is on a collision course. Impact is certain.', confirm: 'C' }
      : { word: 'CLEAR', text: 'Every orbit is CLEAR. Nothing will strike us.', rule: ['C'] } },
  prophets: { src: 'Prophets', kind: 'sequence', tier: 2,
    make: d => ({
      V: { text: '"A breath that kills, passed hand to hand: the sickness of the last days." (A PLAGUE)', confirm: 'V' },
      D: { text: '"The mountains will split, and the deep will burn." (A CATACLYSM)', confirm: 'D' },
      C: { text: '"A great star called Wormwood will fall from heaven, blazing like a torch." (AN IMPACT)', confirm: 'C' },
      A: { text: '"Chariots of fire not made by human hands will come for the harvest." (AN INVASION)', confirm: 'A' },
    }[d]) },
  watchmen: { src: 'Watchmen on the Walls', kind: 'sequence', tier: 3,
    make: d => ({
      V: { text: 'PLAGUE. Seal the cities, perfect the vaccine, and screen anyone who boards an Ark.', confirm: 'V' },
      D: { text: 'CATACLYSM. Go deep, build to bend, store seed and water. Or leave the world.', confirm: 'D' },
      C: { text: 'IMPACT. Turn it aside with rockets and warheads, or be deep underground or far away when it lands.', confirm: 'C' },
      A: { text: 'INVASION. Arm the heavens. Any ship that flees without an armed escort will be hunted down.', confirm: 'A' },
    }[d]) },
  sigint: { src: 'Signals Intelligence', kind: 'anagram', tier: 3,
    make: d => d === 'A'
      ? { word: 'HUNTERS', text: 'They are HUNTERS who track engine heat. Escort any Ark with orbital weapons or it dies.', confirm: 'A' }
      : { word: 'NOBODY', text: 'NOBODY is talking out there. This is not an invasion.', rule: ['A'] } },
};

// Free omens at set times: vague at first, clearer later.
const OMENS = {
  V: ['Livestock cough through the night.', 'Travelers arrive feverish and grey-lipped.', 'Healers whisper that the sickness is in every city.'],
  D: ['Wells run warm and taste of sulfur.', 'The ground hums at night. Hot springs boil over.', 'The northern mountain bulges and smokes.'],
  C: ['A new star appears, faint and red.', 'The new star is brighter every night. It has a tail.', 'The "star" now casts shadows at midnight.'],
  A: ['Radios hiss with patterns no one sent.', 'Lights move against the stars in formation.', 'Something large blots out a constellation, then moves on.'],
};
