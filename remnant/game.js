// REMNANT — game logic
'use strict';

const DURATION = 600;           // ten minutes, every time
const TARGET = 10;              // % that must survive
const QUEUE_MAX = 80;
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtPop = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : Math.round(n).toString();

let S = null;      // game state
let D = null;      // derived values from researched techs

function newGame() {
  S = {
    t: 0, running: false, paused: false, over: false, ending: null,
    doom: pick(['V', 'D', 'C', 'A']),
    pop: 800, stab: 55, faith: 20, fear: 5, loyalty: 70,
    done: new Set(START_TECHS), damaged: new Set(), progress: {},
    current: null, queue: [], rush: false,
    obedience: 0, coupUntil: 0, haltUntil: 0, haltReason: '', boostUntil: 0,
    clues: [], knowledge: { V: null, D: null, C: null, A: null }, secretsHidden: 0,
    edictCd: {}, decisions: [], usedDecisions: {},
    log: [], nextEvent: 30, nextDecision: 45, omen: 0,
    puzzleOpen: null, contagion: 0, kingAnointed: false,
    arkLaunched: false, impactorFired: false,
    stats: { accidents: 0, setbacks: 0, decoded: 0, researched: 0 },
    layout: [], fx: [], shake: 0,
  };
  derive();
}

// ---------- Derived values ----------
function derive() {
  const d = { r: 0, s: 0, f: 0, p: 0, m: 0, l: 0, k: 0, V: 0, D: 0, C: 0, A: 0, count: {} };
  for (const b of BRANCHES) d.count[b.id] = 0;
  for (const id of S.done) {
    const t = TECHS[id];
    if (t.era > 0) d.count[t.branch]++;
    if (S.damaged.has(id)) continue;
    for (const k in t.fx) d[k] += t.fx[k];
  }
  if (S.kingAnointed) { d.m += 2; d.l += 5; }
  d.popCap = 1000 + d.p;
  d.total = Object.values(d.count).reduce((a, b) => a + b, 0);
  D = d;
}
const has = id => S.done.has(id) && !S.damaged.has(id);
const researched = id => S.done.has(id);

function specialization() {
  // share of non-civ research concentrated in one branch
  let best = null, max = 0, tot = 0;
  for (const b of BRANCHES) { if (b.id === 'civ') continue; tot += D.count[b.id]; if (D.count[b.id] > max) { max = D.count[b.id]; best = b.id; } }
  return { branch: best, share: tot >= 6 ? max / tot : 0 };
}

function researchRate() {
  if (S.t < S.coupUntil || S.t < S.haltUntil) return 0;
  let r = 1.1 * (1 + D.r / 100) * Math.pow(S.pop / 1000, 0.35) * (0.7 + 0.5 * S.stab / 100);
  if (S.rush) r *= 1.8;
  if (S.t < S.boostUntil) r *= 1.2;
  if (S.puzzleOpen) r *= 0.3;
  return r;
}

function era() {
  let e = 0;
  for (const id of S.done) e = Math.max(e, TECHS[id].era);
  return e;
}

function available(id) {
  const t = TECHS[id];
  return !S.done.has(id) && t.req.every(r => S.done.has(r));
}

// ---------- Projects (tech / repair / decode) ----------
function projectCost(p) {
  if (p.kind === 'tech') return TECHS[p.id].cost;
  if (p.kind === 'repair') return Math.ceil(TECHS[p.id].cost * 0.35);
  if (p.kind === 'decode') return S.clues.find(c => c.id === p.id).decodeCost;
}
function projectName(p) {
  if (p.kind === 'tech') return TECHS[p.id].name;
  if (p.kind === 'repair') return 'Repair: ' + TECHS[p.id].name;
  return 'Decode: ' + S.clues.find(c => c.id === p.id).src;
}
function projectKey(p) { return p.kind + ':' + p.id; }
function projectBranch(p) { return p.kind === 'decode' ? null : TECHS[p.id].branch; }
function inPlan(p) { const k = projectKey(p); return (S.current && projectKey(S.current) === k) || S.queue.some(q => projectKey(q) === k); }

function enqueue(p) {
  if (inPlan(p)) return false;
  if (S.queue.length >= QUEUE_MAX) { toast('Queue is full.', 'warn'); return false; }
  S.queue.push(p);
  if (!S.current) nextProject();
  return true;
}

function clickTech(id) {
  if (!S.running || S.over) return;
  if (S.damaged.has(id)) { enqueue({ kind: 'repair', id }); refreshUI(); return; }
  if (S.done.has(id)) return;
  const p = { kind: 'tech', id };
  if (inPlan(p)) { dequeue(p); refreshUI(); return; }
  if (available(id)) { enqueue(p); refreshUI(); return; }
  // locked: queue the missing chain in order
  const chain = [], seen = new Set();
  (function add(x) {
    if (S.done.has(x) || seen.has(x)) return;
    for (const r of TECHS[x].req) add(r);
    seen.add(x); chain.push(x);
  })(id);
  for (const x of chain) enqueue({ kind: 'tech', id: x });
  refreshUI();
}

function dequeue(p) {
  const k = projectKey(p);
  if (S.current && projectKey(S.current) === k) { S.current = S.queue.shift() || null; return; }
  S.queue = S.queue.filter(q => projectKey(q) !== k);
}

function stale(p) {
  if (p.kind === 'tech') return S.done.has(p.id);
  if (p.kind === 'repair') return !S.damaged.has(p.id);
  return S.clues.find(c => c.id === p.id).solved;
}
function startable(p) { return !stale(p) && (p.kind !== 'tech' || available(p.id)); }
function nextProject() {
  S.current = null;
  S.queue = S.queue.filter(p => !stale(p));
  const i = S.queue.findIndex(startable);
  if (i >= 0) S.current = S.queue.splice(i, 1)[0];
}

function completeProject(p) {
  const key = projectKey(p);
  delete S.progress[key];
  if (p.kind === 'tech') finishTech(p.id);
  else if (p.kind === 'repair') { S.damaged.delete(p.id); derive(); log(`🔧 ${TECHS[p.id].name} repaired.`, 'good'); }
  else if (p.kind === 'decode') solveClue(S.clues.find(c => c.id === p.id), true);
  nextProject();
}

function finishTech(id) {
  const t = TECHS[id];
  S.done.add(id); S.stats.researched++;
  derive();
  log(`✔ ${t.name} discovered.`, 'tech');
  addBuilding(id);
  if (t.clue) addClue(t.clue);
  if (id === 'covenant') log('📜 The Covenant is made. Obedience will now be tested — and remembered.', 'faith');
  if (id === 'launch') attemptLaunch();
  if (id === 'impactor') { S.impactorFired = true; }
  // risky tech: chance of an immediate accident when rushed
  if (t.risky && S.rush && Math.random() < 0.25) accident(t.branch, id);
}

function attemptLaunch() {
  let fail = 0.12 + (S.rush ? 0.2 : 0) - (has('satellites') ? 0.04 : 0);
  if (Math.random() < fail) {
    S.damaged.add('launch'); derive();
    S.pop *= 0.98; S.stab -= 12; S.fear += 10;
    S.stats.setbacks++;
    fxExplosion(0.5, 0.25, '#ffb347', 120); S.shake = 1.2;
    log('💥 THE ARK EXPLODED ON THE PAD. Repair and relaunch it before the end.', 'bad');
    toast('💥 The Ark exploded on the launch pad!', 'bad');
  } else {
    S.arkLaunched = true;
    log('🚀 The Ark has launched, carrying the chosen few toward another star.', 'good');
    toast('🚀 The Ark is away!', 'good');
  }
}

// ---------- Clues & puzzles ----------
const SEQS = [
  () => { const a = Math.floor(rnd(2, 9)), d = Math.floor(rnd(3, 12)); return [a, a + d, a + 2 * d, a + 3 * d, a + 4 * d]; },
  () => { const a = Math.floor(rnd(1, 4)), r = Math.floor(rnd(2, 4)); return [a, a * r, a * r * r, a * r ** 3, a * r ** 4]; },
  () => { const o = Math.floor(rnd(1, 5)); return [1, 2, 3, 4, 5].map(n => (n + o) * (n + o)); },
  () => { let a = Math.floor(rnd(1, 4)), b = Math.floor(rnd(2, 6)); const s = [a, b]; while (s.length < 5) s.push(s[s.length - 1] + s[s.length - 2]); return s; },
  () => { const o = Math.floor(rnd(0, 4)); return [1, 2, 3, 4, 5].map(n => (n + o) * (n + o + 1)); },
  () => { const a = Math.floor(rnd(2, 6)); const s = [a]; for (let i = 1; i < 5; i++) s.push(s[i - 1] * 2 + 1); return s; },
];

function scramble(w) {
  let s = w;
  for (let i = 0; i < 20 && (s === w); i++) s = w.split('').sort(() => Math.random() - 0.5).join('');
  return s;
}

function addClue(src) {
  const def = CLUES[src];
  const info = def.make(S.doom);
  const c = { id: src, src: def.src, kind: def.kind, tier: def.tier, ...info, solved: false,
    decodeCost: Math.round(ERA_COST[Math.max(2, Math.min(7, era()))] * (def.tier === 1 ? 0.7 : 1.0)) };
  if (c.kind === 'caesar') { c.shift = Math.floor(rnd(3, 23)); c.cipher = caesar(c.text, c.shift); c.dial = 0; }
  if (c.kind === 'anagram') { c.scrambled = scramble(c.word); }
  if (c.kind === 'sequence') { c.seq = pick(SEQS)(); }
  S.clues.push(c);
  log(`🔎 A mystery from ${c.src} awaits decoding in the Archive.`, 'clue');
  toast(`🔎 New mystery: ${c.src}`, 'clue');
}

function caesar(s, k) {
  return s.replace(/[A-Z]/g, ch => String.fromCharCode((ch.charCodeAt(0) - 65 + k + 26) % 26 + 65));
}

function solveClue(c, byScholars) {
  if (c.solved) return;
  c.solved = true; S.stats.decoded++;
  if (c.confirm) for (const k in S.knowledge) S.knowledge[k] = (k === c.confirm);
  if (c.rule) for (const k of c.rule) S.knowledge[k] = false;
  // if only one remains, it's confirmed
  const left = Object.keys(S.knowledge).filter(k => S.knowledge[k] !== false);
  if (left.length === 1) S.knowledge[left[0]] = true;
  log(`🗝 ${byScholars ? 'Scholars decoded' : 'You decoded'} the ${c.src} mystery: “${c.text}”`, 'clue');
  toast('🗝 Mystery decoded!', 'clue');
  S.queue = S.queue.filter(q => !(q.kind === 'decode' && q.id === c.id));
  if (S.current && S.current.kind === 'decode' && S.current.id === c.id) nextProject();
  if (!S.usedDecisions.truth || S.usedDecisions.truth < 2) queueDecision('truth');
}

// ---------- Survival ----------
function survival() {
  const T = S.doom, parts = [];
  let base = 0.5;
  parts.push(['Scattered survivors', 0.5]);
  let techSum = 0, byBranch = {};
  for (const id of S.done) {
    if (S.damaged.has(id)) continue;
    const v = TECHS[id].fx[T];
    if (v > 0) {
      let val = v;
      if (T === 'V' && S.contagion) val *= 0.9;
      if (S.t < S.coupUntil && TECHS[id].branch === 'mil') val *= 0.5;
      techSum += val;
      byBranch[TECHS[id].branch] = (byBranch[TECHS[id].branch] || 0) + val;
    }
  }
  for (const b of BRANCHES) if (byBranch[b.id]) parts.push([b.name + ' preparations', byBranch[b.id]]);
  let special = 0;
  if (T === 'C' && has('impactor') && has('arsenal')) { special += 10; parts.push(['Nuclear deflection of the comet', 10]); }
  if (has('launch') && S.arkLaunched) {
    let ark = 14, why = 'The Ark reached the stars';
    if (T === 'V' && !has('biolab')) { ark = 0; why = 'The Ark carried the plague aboard (no bio-screening)'; }
    else if (T === 'A' && !has('orbdef')) { ark = 3; why = 'The Ark was hunted down (no orbital escort)'; }
    special += ark; parts.push([why, ark]);
  }
  let divine = 0;
  if (has('remnant')) {
    const ob = clamp(0.6 + 0.12 * S.obedience, 0.2, 1.3);
    if (S.faith >= 62) {
      divine = (S.faith - 60) * 0.5 * ob;
      parts.push([`God spared a faithful remnant (faith ${Math.round(S.faith)}, obedience ${S.obedience >= 0 ? '+' : ''}${S.obedience})`, divine]);
    } else parts.push(['The Remnant Covenant went unanswered — faith had grown cold', 0]);
  } else if (S.faith > 40) {
    divine = S.faith * 0.02; parts.push(['Quiet providence', divine]);
  }
  let mult = 0.6 + 0.5 * S.stab / 100;
  if (S.fear > 85) mult *= 0.85;
  const total = clamp((base + techSum + special) * mult + divine, 0, 100);
  return { total, parts, mult };
}

// ---------- Effects helpers ----------
function addPop(frac) { S.pop = Math.max(200, S.pop * (1 + frac)); }
function damageOne(ids, label) {
  const cand = ids.filter(id => S.done.has(id) && !S.damaged.has(id) && TECHS[id].era > 0);
  if (!cand.length) return null;
  const id = pick(cand); S.damaged.add(id); derive();
  return id;
}
function loseProgress(frac) {
  if (!S.current) return;
  const k = projectKey(S.current);
  S.progress[k] = (S.progress[k] || 0) * (1 - frac);
}
function halt(sec, reason) { S.haltUntil = Math.max(S.haltUntil, S.t + sec); S.haltReason = reason; }

// ---------- Accidents (risk from rushing and putting all eggs in one basket) ----------
function accident(branch, techId) {
  S.stats.accidents++; S.stats.setbacks++;
  let msg, id;
  switch (branch) {
    case 'sci':
      if (researched('rocketry') || techId === 'rocketry') {
        id = damageOne(['rocketry', 'spaceprog', 'satellites', 'station', 'fusiondrive', 'ark']);
        loseProgress(0.5); addPop(-0.01); S.stab -= 6; S.fear += 6;
        fxExplosion(0.82, 0.55, '#ffb347', 90); S.shake = 0.8;
        msg = `🚀💥 A rocket exploded on the pad${id ? ` — ${TECHS[id].name} damaged` : ''}.`;
      } else if (researched('fission')) {
        id = damageOne(['fission']); addPop(-0.02); S.fear += 8;
        fxExplosion(0.3, 0.6, '#b6ff6a', 70);
        msg = '☢ Reactor meltdown! Nuclear Fission damaged.';
      } else { loseProgress(0.6); S.stab -= 4; msg = '🔥 A laboratory fire destroyed months of notes.'; }
      break;
    case 'med':
      id = damageOne(['biolab', 'genetics', 'antibiotics', 'vaccine', 'germ']);
      addPop(-0.05); S.fear += 10; S.stab -= 5;
      msg = `🧪 Lab leak! A test pathogen escaped${id ? ` — ${TECHS[id].name} shut down` : ''}.`;
      break;
    case 'mil':
      S.loyalty -= 20; S.stab -= 6;
      msg = '🎖 A general defies orders and marches troops on the capital. Army loyalty collapses.';
      if (S.loyalty < 40 && D.m >= 4) startCoup();
      break;
    case 'faith':
      S.stab -= 12; S.faith -= 6; damageOne(['temple', 'priesthood', 'tabernacle']);
      msg = '🔥 Zealots split from the faith and burn rival shrines. Schism!';
      break;
    case 'fort':
      id = damageOne(['undercity', 'shelters', 'concrete', 'cellars', 'castle', 'walls']);
      addPop(-0.02); S.stab -= 8;
      msg = `⛏ Tunnel collapse and lockdown riots${id ? ` — ${TECHS[id].name} damaged` : ''}.`;
      break;
    default:
      id = damageOne(['industry', 'electricity', 'steam', 'engineering']);
      addPop(-0.01); S.stab -= 4;
      msg = `🏭 Industrial disaster${id ? ` — ${TECHS[id].name} damaged` : ''}.`;
  }
  log(msg, 'bad'); toast(msg, 'bad');
}

function startCoup() {
  if (S.t < S.coupUntil) return;
  S.coupUntil = S.t + 18; S.stab -= 15; S.fear += 8;
  log('🪖 MILITARY COUP! The generals seize power. All research halts until order returns.', 'bad');
  toast('🪖 Military coup! Research halted.', 'bad');
  S.stats.setbacks++;
}

// ---------- Random events ----------
const EVENTS = [
  { id: 'harvest', w: 3, ok: () => researched('agri'), run: () => { addPop(0.06); return ['🌾 A bountiful harvest. The people multiply.', 'good']; } },
  { id: 'genius', w: 3, ok: () => S.current && S.current.kind === 'tech', run: () => {
      const k = projectKey(S.current); S.progress[k] = (S.progress[k] || 0) + projectCost(S.current) * 0.35;
      return [`💡 A prodigy is born! Breakthrough on ${projectName(S.current)}.`, 'good']; } },
  { id: 'golden', w: 2, ok: () => S.stab > 55, run: () => { S.stab += 10; S.fear -= 6; return ['☀ A season of peace. Spirits rise.', 'good']; } },
  { id: 'manna', w: 3, ok: () => has('covenant') && S.obedience >= 2, run: () => { addPop(0.06); S.faith += 6; return ['🍞 Provision from heaven: the faithful lack nothing.', 'good']; } },
  { id: 'revival', w: 2, ok: () => D.count.faith >= 2, run: () => { S.faith += 10; return ['🕯 Spontaneous revival in the villages.', 'good']; } },
  { id: 'plague', w: 3, ok: () => D.V < 3 && S.t > 60, run: () => { addPop(-0.06); S.fear += 6; return ['🤒 A seasonal plague sweeps through. (Medicine reduces these.)', 'bad']; } },
  { id: 'famine', w: 3, ok: () => !researched('irrigation') && S.t > 90, run: () => { addPop(-0.05); S.stab -= 5; return ['🥀 Drought and famine.', 'bad']; } },
  { id: 'library', w: 2, ok: () => researched('writing') && !researched('printing') && S.current, run: () => { loseProgress(0.4); return ['🔥 The great library burns. Research lost.', 'bad']; } },
  { id: 'bombing', w: 6, ok: () => S.stab < 45 && D.total >= 6, run: () => {
      const id = damageOne(TECH_LIST.filter(t => t.era >= 3 && t.branch !== 'faith').map(t => t.id));
      S.stab -= 4; S.fear += 6; fxExplosion(rnd(0.15, 0.85), 0.62, '#ff7b3d', 60); S.shake = 0.6;
      return [`💣 Radicals bombed critical infrastructure${id ? ` — ${TECHS[id].name} destroyed. Repair it from the tree.` : '.'}`, 'bad']; } },
  { id: 'priests', w: 5, ok: () => D.count.faith >= 4 && (S.stab < 50 || S.obedience < 0), run: () => {
      S.faith -= 14; S.stab -= 5; const id = damageOne(['temple', 'priesthood', 'tabernacle', 'altar']);
      return [`✊ The people rebel against the religious leaders${id ? ` — ${TECHS[id].name} sacked` : ''}.`, 'bad']; } },
  { id: 'coup', w: 8, ok: () => D.m >= 6 && S.loyalty < 35, run: () => { startCoup(); return null; } },
  { id: 'judgment', w: 6, ok: () => has('covenant') && S.obedience < 0, run: () => {
      addPop(-0.05); S.faith -= 4; S.stab -= 5; return ['⛈ Drought from heaven: the Covenant has been broken.', 'bad']; } },
  { id: 'quake', w: 2, ok: () => !has('seismic') && D.total > 8, run: () => {
      addPop(-0.01); const id = damageOne(['walls', 'castle', 'temple', 'engineering', 'irrigation']); S.shake = 0.9;
      return [`🌍 An earthquake${id ? ` damages ${TECHS[id].name}` : ' rattles the cities'}.`, 'bad']; } },
  { id: 'cult', w: 4, ok: () => S.fear > 60, run: () => { addPop(-0.03); S.stab -= 6; return ['🌑 A doomsday cult leads thousands into the wilderness.', 'bad']; } },
  { id: 'meltdown', w: 2, ok: () => has('fission') && !S.rush, run: () => { accident('sci'); return null; } },
  { id: 'leak', w: 3, ok: () => S.secretsHidden > 0, run: () => {
      S.secretsHidden--; S.stab -= 15; S.fear += 15;
      return ['📰 Your hidden findings leaked. The people feel betrayed — panic in the streets.', 'bad']; } },
];

function randomEvent() {
  const pool = EVENTS.filter(e => e.ok());
  if (!pool.length) return;
  let r = Math.random() * pool.reduce((a, e) => a + e.w, 0);
  const e = pool.find(e => (r -= e.w) < 0) || pool[0];
  const res = e.run();
  if (res) { log(res[0], res[1]); toast(res[0], res[1]); if (res[1] === 'bad') S.stats.setbacks++; }
}

// ---------- Council decisions (game keeps running; default chosen on timeout) ----------
const DECISIONS = {
  idol: { ok: () => has('covenant'), title: 'The Golden Image',
    text: 'While your leaders pray on the mountain, the people melt their jewelry into an idol and dance around it.',
    opts: [
      { label: 'Destroy the idol', hint: 'Obey. Faith +, stability −', run: () => { S.obedience++; S.faith += 10; S.stab -= 8; } },
      { label: 'Let them have it', hint: 'Disobey. Stability +, faith −−', run: () => { S.obedience--; S.faith -= 12; S.stab += 6; } } ], def: 1 },
  king: { ok: () => has('judges'), once: true, title: 'Give Us a King',
    text: 'The elders demand a king "like all the other nations" to lead them in battle.',
    opts: [
      { label: 'Warn them and refuse', hint: 'Obey. Stability −, faith +', run: () => { S.obedience++; S.stab -= 6; S.faith += 5; } },
      { label: 'Anoint a king', hint: 'Disobey. Military +2 permanently', run: () => { S.obedience--; S.kingAnointed = true; derive(); S.loyalty += 10; } } ], def: 1 },
  jericho: { ok: () => has('covenant') && researched('army'), once: true, title: 'The Silent March',
    text: 'The word comes: march around the enemy fortress in silence for seven days. The generals scoff.',
    opts: [
      { label: 'Obey and march', hint: 'Research halts 7s, then faith ++ and plunder', run: () => { S.obedience++; halt(7, 'The silent march'); S.faith += 8; S.stab += 5; addPop(0.04); } },
      { label: 'Storm the walls', hint: 'Disobey. Lose soldiers', run: () => { S.obedience--; addPop(-0.03); S.loyalty += 5; } } ], def: 1 },
  giant: { ok: () => researched('spears') && S.t > 70, once: true, title: 'The Champion',
    text: 'A giant warrior of a raiding tribe challenges your people to single combat. A shepherd boy volunteers.',
    opts: [
      { label: 'Send the shepherd', hint: 'A gamble on faith (wins if faith ≥ 45)', run: () => {
          if (S.faith >= 45) { S.stab += 12; S.faith += 8; S.obedience++; log('🪨 The giant falls to a single stone!', 'good'); }
          else { addPop(-0.04); S.stab -= 10; log('The boy is slain. The raiders pillage.', 'bad'); } } },
      { label: 'Send the army', hint: 'Costly but sure', run: () => { addPop(-0.03); S.loyalty += 5; } } ], def: 1 },
  radicals: { ok: () => S.stab < 55 && S.t > 90, title: 'Radical Manifesto',
    text: 'A radical faction demands an end to "the Council\'s obsession with doom" and threatens violence.',
    opts: [
      { label: 'Negotiate', hint: 'Lose 25% of current progress, stability +', run: () => { loseProgress(0.25); S.stab += 8; } },
      { label: 'Crack down', hint: 'Stability −, fear +, bombings likelier', run: () => { S.stab -= 6; S.fear += 6; S.loyalty += 5; } } ], def: 1 },
  generals: { ok: () => D.m >= 4, title: 'The Generals\' Budget',
    text: 'The generals demand a larger share of the nation\'s labor. They are not asking politely.',
    opts: [
      { label: 'Approve', hint: 'Research halts 6s, loyalty ++', run: () => { halt(6, 'Diverted to the army'); S.loyalty += 15; } },
      { label: 'Deny', hint: 'Loyalty −−', run: () => { S.loyalty -= 15; } } ], def: 1 },
  trial: { ok: () => S.current && S.current.kind === 'tech' && TECHS[S.current.id].era >= 5 && ['sci', 'med', 'mil'].includes(TECHS[S.current.id].branch), title: 'Skip the Safety Trials?',
    text: () => `Engineers working on ${S.current ? projectName(S.current) : 'a project'} want to skip safety protocols to save time.`,
    opts: [
      { label: 'Skip them', hint: '+40% progress, 40% chance of accident', run: () => {
          if (!S.current || S.current.kind !== 'tech') return;
          const k = projectKey(S.current); S.progress[k] = (S.progress[k] || 0) + projectCost(S.current) * 0.4;
          if (Math.random() < 0.4) accident(TECHS[S.current.id].branch, S.current.id); } },
      { label: 'Do it right', hint: 'No change', run: () => {} } ], def: 1 },
  refugees: { ok: () => D.count.fort >= 2 && S.t > 120, title: 'Refugees at the Gate',
    text: 'Thousands of refugees from a fallen kingdom beg to be let in. Some look sick.',
    opts: [
      { label: 'Open the gates', hint: 'Population +, faith +, unknown risk', run: () => { addPop(0.07); S.faith += 4; if (S.doom === 'V') S.contagion = 1; } },
      { label: 'Seal the gates', hint: 'Faith −, stability +', run: () => { S.faith -= 6; S.stab += 3; } } ], def: 0 },
  sabbath: { ok: () => has('sabbath'), title: 'Work Through the Sabbath?',
    text: 'The foremen say the doom will not wait for a day of rest.',
    opts: [
      { label: 'Keep the Sabbath', hint: 'Obey. Research halts 5s, faith +', run: () => { S.obedience++; halt(5, 'Sabbath rest'); S.faith += 5; S.stab += 2; } },
      { label: 'Work through it', hint: 'Disobey. +15% progress, faith −', run: () => { S.obedience--; S.faith -= 7;
          if (S.current) { const k = projectKey(S.current); S.progress[k] = (S.progress[k] || 0) + projectCost(S.current) * 0.15; } } } ], def: 1 },
  truth: { ok: () => true, title: 'Tell the People?',
    text: 'You have learned something about the coming doom. Should the people know?',
    opts: [
      { label: 'Tell the truth', hint: 'Fear +, faith +', run: () => { S.fear += 10; S.faith += 3; S.stab += 2; } },
      { label: 'Keep it secret', hint: 'Calm now… unless it leaks', run: () => { S.secretsHidden++; S.stab += 3; } } ], def: 1 },
  prophet: { ok: () => S.fear > 45, title: 'A Doomsday Preacher',
    text: 'A wild-eyed preacher in the square proclaims the end is near. Crowds gather.',
    opts: [
      { label: 'Arrest him', hint: 'Stability +, faith −', run: () => { S.stab += 5; S.faith -= 4; } },
      { label: 'Let him preach', hint: 'Fear +, faith +', run: () => { S.fear += 8; S.faith += 5; } } ], def: 0 },
  tax: { ok: () => S.t > 60, title: 'A Labor Levy',
    text: 'Draft every able body into the national effort for a season?',
    opts: [
      { label: 'Impose the levy', hint: 'Research +20% for 30s, stability −', run: () => { S.boostUntil = S.t + 30; S.stab -= 9; } },
      { label: 'Ease the burden', hint: 'Stability +', run: () => { S.stab += 6; } } ], def: 1 },
};

function queueDecision(id) {
  if (S.decisions.some(d => d.id === id)) return;
  const def = DECISIONS[id];
  S.usedDecisions[id] = (S.usedDecisions[id] || 0) + 1;
  S.decisions.push({ id, expires: S.t + 25 });
}
function randomDecision() {
  const pool = Object.keys(DECISIONS).filter(id => id !== 'truth' && DECISIONS[id].ok() &&
    !(DECISIONS[id].once && S.usedDecisions[id]) && (S.usedDecisions[id] || 0) < 3 && !S.decisions.some(d => d.id === id));
  if (!pool.length || S.decisions.length >= 2) return;
  // faith tests are more frequent once the covenant is made
  const faithy = pool.filter(id => ['idol', 'king', 'jericho', 'sabbath'].includes(id));
  queueDecision(faithy.length && Math.random() < 0.5 ? pick(faithy) : pick(pool));
}
function resolveDecision(i, optIdx, auto) {
  const d = S.decisions[i]; if (!d) return;
  const def = DECISIONS[d.id];
  S.decisions.splice(i, 1);
  def.opts[optIdx].run();
  log(`⚖ ${def.title}: ${auto ? '(no answer — the council defaulted) ' : ''}${def.opts[optIdx].label}.`, 'decision');
  refreshUI();
}

// ---------- Edicts ----------
const EDICTS = [
  { id: 'festival', name: 'Hold a Festival', req: null, cd: 45, hint: 'Stability +12, fear −6. Research halts 6s.',
    run: () => { S.stab += 12; S.fear -= 6; halt(6, 'Festival'); } },
  { id: 'calm', name: 'Address the Nation', req: 'writing', cd: 50, hint: 'Fear −15.',
    run: () => { S.fear -= 15; } },
  { id: 'prayer', name: 'Day of Prayer', req: 'shaman', cd: 40, hint: 'Faith +10, fear −5. Research halts 5s.',
    run: () => { S.faith += 10; S.fear -= 5; halt(5, 'Day of prayer'); } },
  { id: 'martial', name: 'Martial Law', req: 'army', cd: 60, hint: 'Stability +18. Loyalty −8, faith −4.',
    run: () => { S.stab += 18; S.loyalty -= 8; S.faith -= 4; } },
  { id: 'repent', name: 'Fast & Repent', req: 'repentance', cd: 60, hint: 'Obedience +1, faith +8. Research halts 8s.',
    run: () => { S.obedience++; S.faith += 8; halt(8, 'National fast'); } },
];
function useEdict(id) {
  const e = EDICTS.find(e => e.id === id);
  if (!S.running || S.over || (e.req && !has(e.req)) || (S.edictCd[id] || 0) > S.t) return;
  e.run(); S.edictCd[id] = S.t + e.cd;
  log(`📣 Edict: ${e.name}.`, 'decision');
  refreshUI();
}

// ---------- Main update ----------
function update(dt) {
  if (!S.running || S.paused || S.over) return;
  if (S.ending) return;
  S.t += dt;
  const T = S.t / DURATION;

  // fear rises as the end nears
  const known = Object.values(S.knowledge).some(v => v === true) ? 8 : 0;
  const fearT = clamp(8 + 62 * Math.pow(T, 1.6) + known - D.k - (has('media') ? 4 : 0), 0, 100);
  S.fear += (fearT - S.fear) * 0.04 * dt;

  const spec = specialization();
  const stabT = clamp(48 + D.s - S.fear * 0.35 - (S.rush ? 8 : 0) - (spec.share > 0.55 ? 6 : 0) - (S.t < S.coupUntil ? 10 : 0), 0, 100);
  S.stab += (stabT - S.stab) * 0.035 * dt;

  const faithT = clamp(15 + D.f * 0.7 + (has('covenant') ? S.obedience * 3 : 0) + S.fear * 0.1 - T * 15, 0, 100);
  S.faith += (faithT - S.faith) * 0.025 * dt;

  const loyT = clamp(72 + D.l - D.m * 2.6, 0, 100);
  S.loyalty += (loyT - S.loyalty) * 0.03 * dt;

  S.stab = clamp(S.stab, 0, 100); S.faith = clamp(S.faith, 0, 100); S.fear = clamp(S.fear, 0, 100); S.loyalty = clamp(S.loyalty, 0, 100);

  // population
  S.pop += (D.popCap - S.pop) * (S.pop < D.popCap ? 0.03 : 0.01) * dt;

  // research
  if (S.current && stale(S.current)) nextProject();
  if (!S.current && S.queue.length) nextProject();
  if (S.current) {
    const k = projectKey(S.current);
    S.progress[k] = (S.progress[k] || 0) + researchRate() * dt;
    if (S.progress[k] >= projectCost(S.current)) completeProject(S.current);
  }

  // hazards: rushing & specialization
  if (S.current && S.current.kind === 'tech' && researchRate() > 0) {
    const b = TECHS[S.current.id].branch;
    let h = 0;
    if (S.rush) h += 0.005;
    if (spec.branch === b && spec.share > 0.5) h += 0.004 * (spec.share - 0.4) * 5;
    if (TECHS[S.current.id].risky) h *= 1.8;
    if (Math.random() < h * dt) accident(b, S.current.id);
  }

  // coup end
  if (S.coupUntil && S.t >= S.coupUntil && S.coupUntil > 0) {
    S.coupUntil = 0; S.loyalty = 55; log('🕊 The junta collapses. Civilian rule is restored.', 'good');
  }

  // scheduled events & decisions
  if (S.t >= S.nextEvent) { randomEvent(); S.nextEvent = S.t + rnd(18, 32); }
  if (S.t >= S.nextDecision) { randomDecision(); S.nextDecision = S.t + rnd(28, 45); }
  for (let i = S.decisions.length - 1; i >= 0; i--) {
    if (S.t >= S.decisions[i].expires) resolveDecision(i, DECISIONS[S.decisions[i].id].def, true);
  }

  // omens
  const omenTimes = [240, 390, 510];
  if (S.omen < 3 && S.t >= omenTimes[S.omen]) {
    const o = OMENS[S.doom][S.omen++];
    log(`👁 OMEN: ${o}`, 'omen'); toast(`👁 Omen: ${o}`, 'omen');
  }

  if (S.t >= DURATION) { S.t = DURATION; beginEnding(); }
}

function beginEnding() {
  S.ending = { start: performance.now() };
  closePuzzle();
  S.result = survival();
  setTimeout(showResults, 7500);
}

// ---------- Logging & toasts ----------
function log(msg, cls) {
  const ts = clockText(DURATION - S.t);
  S.log.unshift({ ts, msg, cls });
  if (S.log.length > 80) S.log.pop();
  logDirty = true;
}
function toast(msg, cls) {
  const el = document.createElement('div');
  el.className = 'toast ' + (cls || '');
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.classList.add('fade'), 4200);
  setTimeout(() => el.remove(), 5000);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
}
function clockText(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ---------- UI ----------
let logDirty = true, treeBuilt = false, lastUI = 0;
const tipEl = () => $('#tooltip');

function buildTree() {
  const tree = $('#tree');
  tree.innerHTML = '';
  tree.style.gridTemplateColumns = `56px repeat(${BRANCHES.length}, minmax(120px, 1fr))`;
  tree.appendChild(div('th corner', ''));
  for (const b of BRANCHES) { const h = div('th', b.name); h.style.color = b.color; tree.appendChild(h); }
  for (let e = 0; e < ERAS.length; e++) {
    tree.appendChild(div('eraLabel', ERAS[e]));
    for (const b of BRANCHES) {
      const cell = div('cell', '');
      for (const t of TECH_LIST.filter(t => t.branch === b.id && t.era === e)) {
        const chip = div('chip', '');
        chip.dataset.id = t.id;
        chip.style.setProperty('--bc', b.color);
        chip.innerHTML = `<span class="nm">${t.name}</span><span class="badge"></span><span class="bar"></span>`;
        chip.addEventListener('click', () => clickTech(t.id));
        chip.addEventListener('mouseenter', ev => showTip(t.id, ev));
        chip.addEventListener('mousemove', moveTip);
        chip.addEventListener('mouseleave', () => tipEl().style.display = 'none');
        cell.appendChild(chip);
      }
      tree.appendChild(cell);
    }
  }
  treeBuilt = true;
}

const htmlCache = {};
function setHTML(sel, html) { if (htmlCache[sel] !== html) { htmlCache[sel] = html; $(sel).innerHTML = html; } }
function div(cls, html) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; }

function protText(t) {
  const keys = ['V', 'D', 'C', 'A'].filter(k => t.fx[k] > 0);
  let extra = '';
  if (t.id === 'impactor') extra = `<div>☄️ Deflects an incoming body (+10 more with Nuclear Arsenal)</div>`;
  if (t.id === 'launch') extra = `<div>🚀 Saves a fraction of humanity from any doom — if nothing goes wrong aboard.</div>`;
  if (t.id === 'remnant') extra = `<div>🙏 Divine protection against any doom, scaled by faith and obedience.</div>`;
  if (!keys.length) return extra;
  const dots = v => v >= 5 ? '●●●' : v >= 1.5 ? '●●○' : '●○○';
  return extra + '<div class="prot">Guards against: ' + keys.map(k => `${DOOMS[k].icon} ${DOOMS[k].short} <b>${dots(t.fx[k])}</b>`).join(' &nbsp; ') + '</div>';
}

function fxText(t) {
  const f = t.fx, out = [];
  if (f.r) out.push(`Research ${f.r > 0 ? '+' : ''}${f.r}%`);
  if (f.p) out.push(`Population cap +${fmtPop(f.p)}`);
  if (f.s) out.push(`Stability ${f.s > 0 ? '+' : ''}${f.s}`);
  if (f.f) out.push(`Faith ${f.f > 0 ? '+' : ''}${f.f}`);
  if (f.m) out.push(`Military +${f.m}`);
  if (f.l) out.push(`Army loyalty ${f.l > 0 ? '+' : ''}${f.l}`);
  if (f.k) out.push(`Calm −${f.k} fear`);
  return out.join(' · ');
}

function showTip(id, ev) {
  const t = TECHS[id], el = tipEl();
  const reqs = t.req.map(r => `<span class="${S.done.has(r) ? 'ok' : 'miss'}">${TECHS[r].name}</span>`).join(', ');
  let state = '';
  if (S.damaged.has(id)) state = `<div class="miss">DAMAGED — click to queue repair (${Math.ceil(t.cost * 0.35)} pts)</div>`;
  else if (S.done.has(id)) state = '<div class="ok">Researched</div>';
  else if (available(id)) state = '<div>Click to research / queue</div>';
  else state = '<div class="dim">Locked — click to queue it with all missing prerequisites</div>';
  el.innerHTML = `<h4 style="color:${BRANCHES.find(b => b.id === t.branch).color}">${t.name}</h4>
    <div class="dim">${ERAS[t.era]} · ${t.cost} pts${t.risky ? ' · <span class="miss">⚠ risky</span>' : ''}</div>
    <p>${t.desc}</p>${fxText(t) ? `<div>${fxText(t)}</div>` : ''}${protText(t)}
    ${t.req.length ? `<div class="dim">Requires: ${reqs}</div>` : ''}${state}`;
  el.style.display = 'block';
  moveTip(ev);
}
function moveTip(ev) {
  const el = tipEl();
  const x = Math.min(ev.clientX + 14, innerWidth - el.offsetWidth - 8);
  const y = ev.clientY + 16 + el.offsetHeight > innerHeight ? ev.clientY - el.offsetHeight - 10 : ev.clientY + 16;
  el.style.left = x + 'px'; el.style.top = y + 'px';
}

function refreshTree() {
  const planIdx = {};
  if (S.current) planIdx[projectKey(S.current)] = 0;
  S.queue.forEach((q, i) => planIdx[projectKey(q)] = i + 1);
  for (const chip of document.querySelectorAll('.chip')) {
    const id = chip.dataset.id;
    const st = S.damaged.has(id) ? 'damaged' : S.done.has(id) ? 'done' : available(id) ? 'avail' : 'locked';
    chip.className = 'chip ' + st;
    const key = (st === 'damaged' ? 'repair:' : 'tech:') + id;
    const badge = chip.querySelector('.badge'), bar = chip.querySelector('.bar');
    if (key in planIdx) { chip.classList.add(planIdx[key] === 0 ? 'active' : 'queued'); badge.textContent = planIdx[key] === 0 ? '▶' : planIdx[key]; }
    else badge.textContent = st === 'damaged' ? '✖' : '';
    const prog = S.progress[key] || 0;
    const cost = st === 'damaged' ? Math.ceil(TECHS[id].cost * 0.35) : TECHS[id].cost;
    bar.style.width = (st === 'done' ? 0 : Math.min(100, prog / cost * 100)) + '%';
  }
}

function meter(id, v, label, invert) {
  const el = $('#m-' + id);
  el.querySelector('.fill').style.width = v + '%';
  el.querySelector('.val').textContent = Math.round(v);
  const bad = invert ? v > 65 : v < 35;
  el.classList.toggle('danger', bad);
}

function refreshUI() {
  if (!S) return;
  if (!treeBuilt) buildTree();
  const left = DURATION - S.t;
  const clock = $('#clock');
  clock.textContent = clockText(left);
  clock.classList.toggle('urgent', left < 120);
  clock.classList.toggle('critical', left < 30);
  $('#era').textContent = ERAS[era()];
  $('#pop').textContent = fmtPop(S.pop);
  $('#rate').textContent = researchRate().toFixed(1);
  meter('stab', S.stab); meter('faith', S.faith); meter('fear', S.fear, '', true); meter('loyal', S.loyalty);
  $('#m-loyal').style.display = D.m >= 2 ? '' : 'none';
  $('#obed').textContent = has('covenant') || researched('covenant') ? `Obedience ${S.obedience >= 0 ? '+' : ''}${S.obedience}` : '';

  // suspects
  const sus = $('#suspects');
  sus.innerHTML = '<span class="lbl">THE DOOM:</span>' + ['V', 'D', 'C', 'A'].map(k => {
    const v = S.knowledge[k];
    return `<span class="sus ${v === true ? 'yes' : v === false ? 'no' : ''}" title="${DOOMS[k].short}">${DOOMS[k].icon}<small>${DOOMS[k].short}</small></span>`;
  }).join('');

  refreshTree();

  // current research
  const cur = $('#current');
  if (S.current) {
    const k = projectKey(S.current), c = projectCost(S.current), p = S.progress[k] || 0;
    const rr = researchRate();
    const eta = rr > 0 ? Math.ceil((c - p) / rr) + 's' : '—';
    let status = '';
    if (S.t < S.coupUntil) status = `<div class="warn">🪖 Coup! Research halted ${Math.ceil(S.coupUntil - S.t)}s</div>`;
    else if (S.t < S.haltUntil) status = `<div class="warn">⏸ ${S.haltReason}: ${Math.ceil(S.haltUntil - S.t)}s</div>`;
    else if (S.puzzleOpen) status = '<div class="warn">Council distracted by decoding (−70%)</div>';
    cur.innerHTML = `<div class="curname">${projectName(S.current)}</div>
      <div class="pbar"><div style="width:${Math.min(100, p / c * 100)}%"></div></div>
      <div class="dim">${Math.floor(p)} / ${c} pts · ${rr.toFixed(1)}/s · ${eta}</div>${status}`;
  } else cur.innerHTML = '<div class="dim">Idle — the people await direction. Click a glowing technology.</div>';

  setHTML('#queue', S.queue.map((q, i) =>
    `<div class="qi" data-i="${i}"><span>${i + 1}. ${projectName(q)}</span><button class="x" data-i="${i}">✕</button></div>`).join('') || '<div class="dim">Queue empty</div>');

  $('#rush').classList.toggle('on', S.rush);
  const spec = specialization();
  $('#basket').innerHTML = spec.share > 0.5
    ? `⚠ All eggs in one basket: ${Math.round(spec.share * 100)}% of your work is ${BRANCHES.find(b => b.id === spec.branch).name}. Accidents likelier.` : '';

  // edicts
  const eds = EDICTS.filter(e => !e.req || researched(e.req));
  setHTML('#edicts', eds.map(e => {
    const cd = Math.max(0, (S.edictCd[e.id] || 0) - S.t);
    const broken = e.req && S.damaged.has(e.req);
    return `<button class="edict" data-id="${e.id}" ${cd > 0 || broken ? 'disabled' : ''} title="${e.hint}">${e.name} <small class="cd"></small></button>`;
  }).join(''));
  for (const b of document.querySelectorAll('#edicts .edict')) {
    const cd = Math.max(0, (S.edictCd[b.dataset.id] || 0) - S.t);
    b.querySelector('.cd').textContent = cd > 0 ? Math.ceil(cd) + 's' : '';
  }

  // decisions
  setHTML('#decisions', S.decisions.map((d, i) => {
    const def = DECISIONS[d.id];
    const text = typeof def.text === 'function' ? def.text() : def.text;
    return `<div class="decision"><div class="dt">⚖ ${def.title} <small class="dtime"></small></div><div class="dbar"><div></div></div><p>${text}</p>
      ${def.opts.map((o, j) => `<button data-d="${i}" data-o="${j}">${o.label}<small>${o.hint}</small></button>`).join('')}</div>`;
  }).join(''));
  document.querySelectorAll('#decisions .decision').forEach((el, i) => {
    const d = S.decisions[i]; if (!d) return;
    const left = Math.max(0, d.expires - S.t);
    el.querySelector('.dtime').textContent = Math.ceil(left) + 's';
    el.querySelector('.dbar div').style.width = (left / 25 * 100) + '%';
  });
  $('#decisionsWrap').style.display = S.decisions.length ? '' : 'none';

  // archive
  setHTML('#archive', S.clues.map(c => {
    if (c.solved) return `<div class="clue solved"><b>${c.src}</b><p>“${c.text}”</p></div>`;
    const queued = inPlan({ kind: 'decode', id: c.id });
    return `<div class="clue"><b>${c.src}</b> <span class="dim">(${c.kind === 'caesar' ? 'cipher' : c.kind === 'anagram' ? 'scrambled word' : 'number lock'})</span>
      <div class="cbtns"><button data-solve="${c.id}">Decode it yourself</button><button data-sch="${c.id}" ${queued ? 'disabled' : ''}>${queued ? 'Scholars assigned' : `Assign scholars (${c.decodeCost} pts)`}</button></div></div>`;
  }).join('') || '<div class="dim">No mysteries yet. Star Lore, Seers & Dreamers, and later sciences uncover clues.</div>');

  if (logDirty) {
    $('#log').innerHTML = S.log.map(l => `<div class="${l.cls}"><span class="ts">${l.ts}</span> ${l.msg}</div>`).join('');
    logDirty = false;
  }
}

// ---------- Puzzles UI ----------
function openPuzzle(id) {
  const c = S.clues.find(c => c.id === id);
  if (!c || c.solved || S.over || S.ending) return;
  S.puzzleOpen = c;
  const m = $('#modal');
  m.classList.remove('hidden');
  renderPuzzle();
}
function closePuzzle() { S && (S.puzzleOpen = null); $('#modal').classList.add('hidden'); }

function renderPuzzle() {
  const c = S.puzzleOpen; if (!c) return;
  const m = $('#modalBody');
  const locked = c.lockUntil && S.t < c.lockUntil;
  let body = '';
  if (c.kind === 'caesar') {
    body = `<p class="dim">The message is written in a rotated script. Turn the dial until the words make sense, then confirm.</p>
      <div class="cipher">${caesar(c.cipher, -c.dial)}</div>
      <div class="dial"><button id="dl">◀</button><span>Shift ${c.dial}</span><button id="dr">▶</button></div>
      <button id="pz-ok" class="primary" ${locked ? 'disabled' : ''}>This reads true</button>`;
  } else if (c.kind === 'anagram') {
    body = `<p class="dim">The key word of this report is scrambled. Unscramble it.</p>
      <div class="cipher big">${c.scrambled.split('').join(' ')}</div>
      ${c.hint ? `<div class="dim">Hint: it starts with “${c.word[0]}” and ends with “${c.word[c.word.length - 1]}”.</div>` : ''}
      <input id="pz-in" maxlength="12" autocomplete="off" placeholder="Answer" ${locked ? 'disabled' : ''}>
      <button id="pz-ok" class="primary" ${locked ? 'disabled' : ''}>Submit</button>`;
  } else {
    body = `<p class="dim">The vision is sealed with a number lock. What comes next?</p>
      <div class="cipher big">${c.seq.slice(0, 4).join(',  ')},  ?</div>
      <input id="pz-in" type="number" autocomplete="off" placeholder="Next number" ${locked ? 'disabled' : ''}>
      <button id="pz-ok" class="primary" ${locked ? 'disabled' : ''}>Unlock</button>`;
  }
  m.innerHTML = `<h3>🔎 Mystery: ${c.src}</h3>${body}
    ${locked ? `<div class="warn">Wrong! The scribes must start over… ${Math.ceil(c.lockUntil - S.t)}s</div>` : ''}
    <div class="dim small">While you decode, research runs at 30%. The clock does not stop.</div>
    <button id="pz-close">Set it aside</button>`;
  const ok = $('#pz-ok'), inp = $('#pz-in');
  if ($('#dl')) { $('#dl').onclick = () => { c.dial = (c.dial + 25) % 26; renderPuzzle(); }; $('#dr').onclick = () => { c.dial = (c.dial + 1) % 26; renderPuzzle(); }; }
  $('#pz-close').onclick = closePuzzle;
  if (inp) { inp.focus(); inp.onkeydown = e => { if (e.key === 'Enter') ok.click(); e.stopPropagation(); }; }
  ok.onclick = () => {
    let right = false;
    if (c.kind === 'caesar') right = c.dial === c.shift;
    else if (c.kind === 'anagram') right = inp.value.trim().toUpperCase() === c.word;
    else right = parseInt(inp.value, 10) === c.seq[4];
    if (right) { solveClue(c, false); closePuzzle(); refreshUI(); }
    else {
      c.lockUntil = S.t + 6; c.fails = (c.fails || 0) + 1;
      if (c.kind === 'anagram' && c.fails >= 2) c.hint = true;
      if (c.kind === 'sequence') c.seq = pick(SEQS)();
      renderPuzzle();
      setTimeout(() => { if (S.puzzleOpen === c) renderPuzzle(); }, 6100);
    }
  };
}

// ---------- Results ----------
function showResults() {
  S.over = true;
  const r = S.result, dm = DOOMS[S.doom];
  const win = r.total >= TARGET;
  const survivors = Math.round(S.pop * r.total / 100);
  const rows = r.parts.filter(p => p[1] > 0 || p[0].includes('unanswered') || p[0].includes('plague aboard')).map(p =>
    `<tr><td>${p[0]}</td><td>${p[1] > 0 ? '+' + p[1].toFixed(1) + '%' : '—'}</td></tr>`).join('');
  const knew = S.knowledge[S.doom] === true ? 'You identified the doom in time.' :
    S.knowledge[S.doom] === false ? 'Your intelligence pointed the wrong way.' : 'You never learned for certain what was coming.';
  $('#resultsBody').innerHTML = `
    <div class="doomname" style="color:${dm.color}">${dm.icon} ${dm.name}</div>
    <p class="dim">${dm.desc}</p>
    <div class="bigpct ${win ? 'win' : 'lose'}">${r.total.toFixed(1)}%</div>
    <div class="verdict ${win ? 'win' : 'lose'}">${win ? 'A REMNANT ENDURES' : 'CIVILIZATION HAS FALLEN'}</div>
    <p>${win ? `${fmtPop(survivors)} of ${fmtPop(S.pop)} people survived. From them, the world begins again.` :
      `Only ${fmtPop(survivors)} of ${fmtPop(S.pop)} survived. You needed ${TARGET}%.`}</p>
    <table class="breakdown">${rows}<tr><td>Stability multiplier (stability ${Math.round(S.stab)}${S.fear > 85 ? ', mass panic' : ''})</td><td>×${r.mult.toFixed(2)}</td></tr></table>
    <p class="dim">${knew} · ${S.stats.researched} discoveries · ${S.stats.decoded} mysteries decoded · ${S.stats.setbacks} setbacks · ${S.stats.accidents} accidents${researched('covenant') ? ` · obedience ${S.obedience >= 0 ? '+' : ''}${S.obedience}` : ''}</p>
    <button id="again" class="primary">Face the doom again</button>`;
  $('#results').classList.remove('hidden');
  $('#again').onclick = () => { $('#results').classList.add('hidden'); startGame(); };
}

// ---------- Boot & loop ----------
function startGame() {
  newGame();
  treeBuilt = false;
  $('#toasts').innerHTML = '';
  S.running = true;
  initScene();
  log('🔥 Your people gather around the fire. Somewhere ahead, in ten minutes, the end is waiting.', 'omen');
  log('Choose what the people should learn next. Prepare at least 10% of them to survive.', 'omen');
  refreshUI();
}

function wire() {
  $('#start').onclick = () => { $('#intro').classList.add('hidden'); startGame(); };
  $('#rush').onclick = () => { if (S) { S.rush = !S.rush; refreshUI(); } };
  $('#pauseBtn').onclick = togglePause;
  document.addEventListener('keydown', e => { if (e.code === 'Space' && S && S.running && !S.puzzleOpen && e.target.tagName !== 'INPUT') { e.preventDefault(); togglePause(); } });
  $('#queue').onclick = e => { const i = e.target.dataset.i; if (e.target.classList.contains('x')) { S.queue.splice(+i, 1); refreshUI(); } };
  $('#current').onclick = () => { if (S.current && S.queue.length) { S.queue.push(S.current); S.current = null; nextProject(); refreshUI(); } };
  $('#edicts').onclick = e => { const b = e.target.closest('button'); if (b) useEdict(b.dataset.id); };
  $('#decisions').onclick = e => { const b = e.target.closest('button'); if (b) resolveDecision(+b.dataset.d, +b.dataset.o, false); };
  $('#archive').onclick = e => {
    const b = e.target.closest('button'); if (!b || !S.running) return;
    if (b.dataset.solve) openPuzzle(b.dataset.solve);
    if (b.dataset.sch) { enqueue({ kind: 'decode', id: b.dataset.sch }); refreshUI(); }
  };
}

function togglePause() {
  if (!S || S.over || S.ending) return;
  S.paused = !S.paused;
  $('#pausedOverlay').classList.toggle('hidden', !S.paused);
  $('#pauseBtn').textContent = S.paused ? '▶ Resume' : '⏸ Pause';
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (S) {
    update(dt);
    drawScene(now, dt);
    if (now - lastUI > 250) { refreshUI(); lastUI = now; }
  }
  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', () => {
  wire();
  newGame(); initScene(); // background scene behind intro
  requestAnimationFrame(frame);
});
